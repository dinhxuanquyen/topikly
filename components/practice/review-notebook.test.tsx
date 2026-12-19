import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLearningHistory } from "@/components/progress/use-learning-history";
import type { AnswerRecord } from "./guest-stats";
import { ReviewNotebook } from "./review-notebook";
import { RESULT } from "@/components/exam/test-fixtures";
import { toResultRecord } from "@/components/exam/exam-state";

const scope = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: scope.userId ? { id: scope.userId } : null }),
}));
vi.mock("@/components/progress/use-learning-history", () => ({ useLearningHistory: vi.fn() }));
vi.mock("./practice-runner", () => ({
  PracticeRunner: ({
    questions,
    freshAttempt,
  }: {
    questions: { id: string }[];
    freshAttempt: boolean;
  }) => (
    <>
      <h2 tabIndex={-1}>Phiên {questions.length} câu</h2>
      <p>{freshAttempt ? "Lượt mới, chưa hiện lời giải" : "Khôi phục lượt cũ"}</p>
    </>
  ),
}));

const now = Date.parse("2026-12-17T12:00:00Z");
const catalog = Array.from({ length: 6 }, (_, index) => ({
  id: `r${index + 1}`,
  title: `Dạng ${index + 1}`,
  skill: "reading" as const,
  type_code: `R0${index + 1}`,
}));
function answers(correct = false): AnswerRecord[] {
  return catalog.map((item) => ({
    program: "topik-ii",
    questionId: item.id,
    type_code: item.type_code,
    skill: item.skill,
    answeredAt: now - 3_600_000,
    correct,
    selectedLabel: "①",
    timeSpentMs: 1000,
  }));
}
function history(rows: AnswerRecord[] = answers()) {
  vi.mocked(useLearningHistory).mockReturnValue({
    program: "topik-ii",
    ready: true,
    failed: false,
    answers: rows,
    progress: [],
    exams: [],
  });
}
const fetchMock = vi.fn();
beforeEach(() => {
  scope.userId = null;
  vi.spyOn(Date, "now").mockReturnValue(now);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  history();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("phiên ôn theo lịch", () => {
  it("tìm không dấu và chỉ gửi các câu phù hợp vào phiên ôn, giữ truy vấn khi quay lại", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => [{ id: "r3" }] });
    render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    fireEvent.change(screen.getByLabelText("Tìm trong sổ câu"), { target: { value: "dang 3" } });
    const list = within(screen.getByRole("region", { name: "Danh sách ôn tập" }));
    expect(list.getByText("R03 · Dạng 3")).toBeInTheDocument();
    expect(list.queryByText("R01 · Dạng 1")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ôn 1 câu" }));
    expect(screen.getByLabelText("Tìm trong sổ câu")).toBeDisabled();
    await screen.findByRole("heading", { name: "Phiên 1 câu" });
    const url = new URL(fetchMock.mock.calls[0]![0], "https://example.test");
    expect(url.searchParams.getAll("id")).toEqual(["r3"]);
    fireEvent.click(screen.getByRole("button", { name: "Về sổ câu" }));
    expect(screen.getByLabelText("Tìm trong sổ câu")).toHaveValue("dang 3");
  });
  it("kết hợp bộ lọc, báo không khớp và xóa cả truy vấn/kỹ năng/dạng", () => {
    history(answers(true));
    render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    fireEvent.change(screen.getByLabelText("Dạng câu"), { target: { value: "R01" } });
    fireEvent.change(screen.getByLabelText("Tìm trong sổ câu"), { target: { value: "r2" } });
    expect(screen.getByText("Không có câu phù hợp với bộ lọc này.")).toBeInTheDocument();
    expect(screen.getByText(/0 câu chưa đến hạn/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ôn 0 câu" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(screen.getByLabelText("Tìm trong sổ câu")).toHaveValue("");
    expect(screen.getByLabelText("Tìm trong sổ câu")).toHaveFocus();
    expect(screen.getByLabelText("Dạng câu")).toHaveValue("");
    expect(screen.getByText(/6 câu chưa đến hạn/)).toBeInTheDocument();
  });
  it("tìm trong câu sai và đánh dấu; đổi tài khoản xóa truy vấn cũ", () => {
    history();
    vi.mocked(useLearningHistory).mockReturnValue({
      program: "topik-ii",
      ready: true,
      failed: false,
      answers: answers(),
      exams: [],
      progress: [
        {
          key: "topik-ii:r2",
          program: "topik-ii",
          questionId: "r2",
          type_code: "R02",
          skill: "reading",
          answered: true,
          lastSelected: "①",
          lastCorrect: false,
          marked: true,
          updatedAt: now,
        },
      ],
    });
    const view = render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    fireEvent.change(screen.getByLabelText("Tìm trong sổ câu"), { target: { value: "R02" } });
    for (const mode of ["Sai khi luyện", "Đã đánh dấu"]) {
      fireEvent.click(screen.getByRole("button", { name: mode }));
      expect(
        within(screen.getByRole("region", { name: "Danh sách ôn tập" })).getByText("R02 · Dạng 2"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ôn 1 câu" })).toBeEnabled();
    }
    scope.userId = "account-search";
    view.rerender(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    expect(screen.getByLabelText("Tìm trong sổ câu")).toHaveValue("");
  });
  it("tìm tên đề và số câu chỉ trong hàng đợi sai từ đề thi", () => {
    vi.mocked(useLearningHistory).mockReturnValue({
      program: "topik-ii",
      ready: true,
      failed: false,
      answers: [],
      progress: [],
      exams: [
        toResultRecord({
          ...RESULT,
          title: "Mini Đọc chuyên đề",
          submittedAt: now - 1000,
          questions: [{ ...RESULT.questions[0]!, questionId: "r1", correct: false, number: 12 }],
        }),
      ],
    });
    render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    fireEvent.click(screen.getByRole("button", { name: "Sai trong đề thi" }));
    fireEvent.change(screen.getByLabelText("Tìm trong sổ câu"), {
      target: { value: "chuyen de cau 12" },
    });
    expect(screen.getByRole("button", { name: "Ôn 1 câu" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Tìm trong sổ câu"), { target: { value: "cau 99" } });
    expect(screen.getByRole("button", { name: "Ôn 0 câu" })).toBeDisabled();
  });
  it("xem quá 20 câu nhưng đổi bộ lọc trả về trang đầu, giữ thứ tự hàng đợi", () => {
    const many = Array.from({ length: 26 }, (_, index) => ({
      ...catalog[0]!,
      id: `many-${String(index).padStart(2, "0")}`,
    }));
    history(many.map((item) => ({ ...answers()[0]!, questionId: item.id })));
    render(<ReviewNotebook program="topik-ii" catalog={many} />);
    expect(screen.queryByText("Đọc · many-25")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Xem thêm 6 câu" }));
    expect(screen.getByText("Đọc · many-25")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Xem thêm/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Tìm trong sổ câu"), { target: { value: "many" } });
    expect(screen.queryByText("Đọc · many-25")).not.toBeInTheDocument();
    expect(screen.getByText("Đọc · many-00")).toBeInTheDocument();
  });
  it("mặc định chọn 5 câu; đổi 10 gửi đúng các ID, mở lượt mới và trả focus về danh sách", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => catalog.map((item) => ({ id: item.id })),
    });
    render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    expect(screen.getByRole("button", { name: "Ôn theo lịch" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Ôn 5 câu" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Số câu mỗi phiên"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Ôn 6 câu" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Phiên 6 câu" })).toHaveFocus());
    expect(screen.getByText("Lượt mới, chưa hiện lời giải")).toBeInTheDocument();
    const url = new URL(fetchMock.mock.calls[0]![0], "https://example.test");
    expect(url.searchParams.getAll("id")).toEqual(catalog.map((item) => item.id));
    fireEvent.click(screen.getByRole("button", { name: "Về sổ câu" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Chọn phiên ôn của bạn" })).toHaveFocus(),
    );
  });
  it("đúng mới đây hẹn tương lai, không tự cho là đã xong vĩnh viễn; bộ lọc cập nhật số câu", () => {
    history(answers(true));
    render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    expect(screen.getByText(/6 câu chưa đến hạn/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ôn 0 câu" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Dạng câu"), { target: { value: "R01" } });
    expect(screen.getByText(/1 câu chưa đến hạn/)).toBeInTheDocument();
  });
  it("khóa bộ lọc trong khi tải, không tạo hai phiên và có thể thử lại khi lỗi mạng", async () => {
    let reject!: (error: Error) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    fireEvent.click(screen.getByRole("button", { name: "Ôn 5 câu" }));
    expect(screen.getByLabelText("Kỹ năng")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ôn theo lịch" })).toBeDisabled();
    await act(async () => reject(new Error("offline")));
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được câu ôn");
    expect(screen.getByRole("button", { name: "Ôn 5 câu" })).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("đổi phạm vi tài khoản trong lúc tải không đưa phiên cũ vào tài khoản mới", async () => {
    let resolve!: (response: unknown) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const view = render(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    fireEvent.click(screen.getByRole("button", { name: "Ôn 5 câu" }));
    scope.userId = "account-1";
    view.rerender(<ReviewNotebook program="topik-ii" catalog={catalog} />);
    await act(async () => resolve({ ok: true, json: async () => [{ id: "r1" }] }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Ôn 5 câu" })).toBeEnabled());
    expect(screen.queryByText("Phiên 1 câu")).not.toBeInTheDocument();
  });
});
