import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CalendarExport } from "./calendar-export";
import type { PlannerCatalog, StudyPlan } from "@/lib/planner/plan";

const plan: StudyPlan = {
  version: 1,
  program: "topik-ii",
  startDate: "2026-12-16",
  examDate: "2026-12-18",
  targetLevel: 3,
  minutesPerDay: 15,
  weakTypeCodes: [],
  completed: {},
};
const catalog: PlannerCatalog = {
  levels: [{ level: 3, label: "3급" }],
  resources: [{ id: "v1", kind: "vocab", title: "경제", href: "/v1", level: 3 }],
};
beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-16T10:00Z"));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("tải lịch học", () => {
  it("xem số buổi theo giờ/múi giờ và tải Blob .ics với thông báo", () => {
    const create = vi.fn<(blob: Blob) => string>(() => "blob:calendar");
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = create;
        static revokeObjectURL = vi.fn();
      },
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe("topikly-topik-ii.ics");
      expect(this.href).toBe("blob:calendar");
    });
    render(<CalendarExport plan={plan} catalog={catalog} />);
    fireEvent.click(screen.getByText("Thêm lịch học vào lịch cá nhân"));
    expect(screen.getByText(/2 buổi học sắp tới/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Múi giờ học"), { target: { value: "korea" } });
    expect(screen.getByText(/1 buổi học sắp tới/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Nhắc trước buổi/));
    fireEvent.click(screen.getByRole("button", { name: "Tải lịch học (.ics)", hidden: true }));
    expect(click).toHaveBeenCalledOnce();
    expect(create.mock.calls[0]![0]).toBeInstanceOf(Blob);
    expect(screen.getByRole("status")).toHaveTextContent("Đã tạo tệp 1 buổi học");
  });
  it("vô hiệu hóa tải khi không còn buổi sắp tới hoặc chưa chọn giờ", () => {
    render(<CalendarExport plan={{ ...plan, examDate: "2026-12-17" }} catalog={catalog} />);
    fireEvent.change(screen.getByLabelText("Giờ bắt đầu học"), { target: { value: "00:00" } });
    expect(screen.getByText(/Không còn buổi học phù hợp/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tải lịch học (.ics)", hidden: true }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Giờ bắt đầu học"), { target: { value: "" } });
    expect(screen.getByText(/Chọn giờ học để xem/)).toBeInTheDocument();
  });
  it("hiện lỗi có thể thử lại khi trình duyệt không tạo được tệp", () => {
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = vi.fn(() => {
          throw new Error("blocked");
        });
      },
    );
    render(<CalendarExport plan={plan} catalog={catalog} />);
    fireEvent.click(screen.getByText("Thêm lịch học vào lịch cá nhân"));
    fireEvent.click(screen.getByRole("button", { name: "Tải lịch học (.ics)", hidden: true }));
    expect(screen.getByRole("alert")).toHaveTextContent("Chưa tạo được tệp lịch");
  });
});
