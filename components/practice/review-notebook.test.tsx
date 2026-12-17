import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLearningHistory } from "@/components/progress/use-learning-history";
import type { AnswerRecord } from "./guest-stats";
import { ReviewNotebook } from "./review-notebook";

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
