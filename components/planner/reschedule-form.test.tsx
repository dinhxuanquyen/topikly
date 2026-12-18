import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, dateKey, type PlannerCatalog, type StudyPlan } from "@/lib/planner/plan";
import { setLearningOwner, scopedName } from "@/lib/sync/scope";
import { invalidatePlanCache, readPlan, writePlan } from "./plan-store";
import { RescheduleForm } from "./reschedule-form";
import { StudyPlanner } from "./study-planner";

const owner = vi.hoisted(() => ({ id: null as string | null }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: owner.id ? { id: owner.id } : null }),
}));
vi.mock("@/components/exam/exam-store", () => ({
  loadLatestResult: vi.fn(async () => null),
  loadExamHistory: vi.fn(async () => []),
}));
const catalog: PlannerCatalog = {
  levels: [{ level: 3, label: "3급" }],
  resources: [
    { id: "v1", kind: "vocab", title: "경제", href: "/v1", level: 3 },
    { id: "g1", kind: "grammar", title: "-느라고", href: "/g1", level: 3 },
  ],
};
let plan: StudyPlan;
let today: string;
let index = 0;
beforeEach(() => {
  owner.id = null;
  setLearningOwner(null);
  localStorage.clear();
  invalidatePlanCache();
  today = dateKey(new Date());
  plan = {
    version: 1,
    createdAt: 1000,
    program: `deadline-${++index}`,
    startDate: addDays(today, -2),
    examDate: addDays(today, 10),
    targetLevel: 3,
    minutesPerDay: 30,
    weakTypeCodes: [],
    completed: { [`${addDays(today, -1)}:vocab:v1`]: today },
  };
  writePlan(plan.program, plan);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  setLearningOwner(null);
});
function mount() {
  const saved = vi.fn();
  const cancel = vi.fn();
  render(
    <RescheduleForm
      plan={plan}
      catalog={catalog}
      today={today}
      onCancel={cancel}
      onSaved={saved}
    />,
  );
  return { saved, cancel };
}
function change(day = addDays(today, 17)) {
  fireEvent.change(screen.getByLabelText("Ngày thi mới"), { target: { value: day } });
}
function save() {
  fireEvent.submit(screen.getByLabelText("Ngày thi mới").closest("form")!);
}

describe("biểu mẫu đổi ngày thi", () => {
  it("xem trước và giữ cả dấu hoàn thành đến từ tab khác trước khi sự kiện storage tới", () => {
    const { saved } = mount();
    change();
    expect(screen.getByText("Thêm 7 ngày ở cuối lịch.")).toBeInTheDocument();
    const latest = { ...plan, completed: { ...plan.completed, [`${today}:grammar:g1`]: today } };
    localStorage.setItem(`topikly:study-plan:v1:${plan.program}`, JSON.stringify(latest));
    save();
    expect(saved).toHaveBeenCalledWith(true);
    expect(readPlan(plan.program).plan).toEqual({ ...latest, examDate: addDays(today, 17) });
  });
  it("chặn cấu hình/ngày thi bị đổi ở tab khác thay vì ghi đè", () => {
    const { saved } = mount();
    change();
    const latest = { ...plan, examDate: addDays(today, 30) };
    localStorage.setItem(`topikly:study-plan:v1:${plan.program}`, JSON.stringify(latest));
    save();
    expect(screen.getByRole("alert")).toHaveTextContent("Lộ trình đã thay đổi");
    expect(saved).not.toHaveBeenCalled();
    expect(readPlan(plan.program).plan).toEqual(latest);
  });
  it("không ghi đè dữ liệu đĩa hỏng bằng bản cache cũ", () => {
    const { saved } = mount();
    change();
    const key = `topikly:study-plan:v1:${plan.program}`;
    localStorage.setItem(key, "{broken");
    save();
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Lộ trình đã thay đổi");
    expect(localStorage.getItem(key)).toBe("{broken");
  });
  it("không ghi từ cache khi lần đọc mới nhất bị chặn", () => {
    const { saved } = mount();
    change();
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    save();
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Chưa đọc được lộ trình mới nhất");
    read.mockRestore();
    expect(readPlan(plan.program).plan).toEqual(plan);
  });
  it("lưu trữ bị chặn vẫn giữ bản tiến độ mới nhất trong bộ nhớ và báo chưa lưu", () => {
    const { saved } = mount();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const latest = { ...plan, completed: { ...plan.completed, [`${today}:grammar:g1`]: today } };
    writePlan(plan.program, latest);
    change();
    save();
    expect(saved).toHaveBeenCalledWith(false);
    expect(readPlan(plan.program).plan).toEqual({ ...latest, examDate: addDays(today, 17) });
  });
  it("ngày không hợp lệ bị chặn kể cả khi bỏ qua validation HTML; hủy không ghi", () => {
    const { saved, cancel } = mount();
    change(today);
    expect(screen.getByRole("button", { name: "Lưu ngày thi mới" })).toBeDisabled();
    save();
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn ngày thi mới");
    fireEvent.click(screen.getByRole("button", { name: "Giữ ngày thi hiện tại" }));
    expect(cancel).toHaveBeenCalledOnce();
    expect(saved).not.toHaveBeenCalled();
    expect(readPlan(plan.program).plan).toEqual(plan);
  });
  it("hết khoảng 366 ngày không cho kéo dài, hướng dẫn tạo lại kế hoạch", () => {
    const expired = { ...plan, startDate: addDays(today, -400), examDate: addDays(today, -40) };
    render(
      <RescheduleForm
        plan={expired}
        catalog={catalog}
        today={today}
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    expect(screen.getByText(/đã hết khoảng thời gian/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu ngày thi mới" })).toBeDisabled();
  });
  it("mở biểu mẫu qua nửa đêm: ngày từng hợp lệ được kiểm tra lại khi lưu", () => {
    const { saved } = mount();
    change(addDays(today, 1));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${addDays(today, 1)}T12:00:00`));
    save();
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn ngày thi mới");
    expect(readPlan(plan.program).plan).toEqual(plan);
  });
  it("mở, hủy và lưu từ trang lộ trình giữ dấu, trả focus đúng và mở lại vẫn còn ngày mới", async () => {
    const view = render(
      <StudyPlanner program={plan.program} catalog={catalog} placementExamId={null} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Đổi ngày thi" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Đổi ngày thi, giữ tiến độ" })).toHaveFocus(),
    );
    change();
    fireEvent.click(screen.getByRole("button", { name: "Giữ ngày thi hiện tại" }));
    expect(screen.getByRole("button", { name: "Đổi ngày thi" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Đổi ngày thi" }));
    change();
    fireEvent.click(screen.getByRole("button", { name: "Lưu ngày thi mới" }));
    expect(screen.getByRole("button", { name: "Đổi ngày thi" })).toHaveFocus();
    expect(readPlan(plan.program).plan?.completed).toEqual(plan.completed);
    view.unmount();
    render(<StudyPlanner program={plan.program} catalog={catalog} placementExamId={null} />);
    expect(readPlan(plan.program).plan?.examDate).toBe(addDays(today, 17));
  });
  it("đổi tài khoản đóng biểu mẫu cũ và không mang tiến độ khách sang tài khoản", async () => {
    const view = render(
      <StudyPlanner program={plan.program} catalog={catalog} placementExamId={null} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Đổi ngày thi" }));
    change();
    act(() => {
      owner.id = "11111111-1111-4111-8111-111111111111";
      setLearningOwner(owner.id);
      writePlan(plan.program, {
        ...plan,
        createdAt: 2222,
        completed: {},
        examDate: addDays(today, 7),
      });
      view.rerender(
        <StudyPlanner program={plan.program} catalog={catalog} placementExamId={null} />,
      );
    });
    expect(screen.queryByLabelText("Ngày thi mới")).not.toBeInTheDocument();
    expect(readPlan(plan.program).plan?.completed).toEqual({});
    expect(
      JSON.parse(localStorage.getItem(`topikly:study-plan:v1:${plan.program}`)!).completed,
    ).toEqual(plan.completed);
    expect(scopedName(`topikly:study-plan:v1:${plan.program}`)).toContain("account:");
  });
});
