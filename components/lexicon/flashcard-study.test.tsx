import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FlashcardStudy } from "./flashcard-study";
import { readReviewCards, rateWord, subscribeReviews } from "./review-store";
import type { VocabWord } from "@/lib/lexicon/types";

const word: VocabWord = {
  id: "v1",
  program: "test",
  hangul: "경제",
  hanja: "經濟",
  han_viet: "kinh tế",
  meaning_vi: "nền kinh tế",
  pos: "noun",
  pos_name_vi: "Danh từ",
  level: 3,
  topics: [],
  false_friend_kind: null,
  reviewed: true,
  syllables: [],
  example_ko: "경제가 발전한다.",
  example_vi: "Kinh tế phát triển.",
  false_friend: null,
  collocations: [],
};
afterEach(() => vi.restoreAllMocks());
describe("Flashcard", () => {
  it("gõ đúng mở từ nhưng chỉ lưu một lượt sau khi tự đánh giá; mở lại giữ lịch ôn", async () => {
    const program = "flash-typing-good";
    const view = render(<FlashcardStudy program={program} words={[word]} />);
    fireEvent.change(await screen.findByLabelText("Cách ôn flashcard"), {
      target: { value: "typing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu ôn 1 thẻ" }));
    expect(screen.getByRole("heading", { name: word.meaning_vi })).toBeVisible();
    expect(screen.queryByRole("heading", { name: word.hangul })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Bạn nhớ từ này đến đâu?" }),
    ).not.toBeInTheDocument();
    const input = screen.getByLabelText("Gõ từ tiếng Hàn");
    fireEvent.change(input, { target: { value: word.hangul.normalize("NFD") } });
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra từ" }));
    expect(screen.getByText(/Khớp chính tả của thẻ\./)).toHaveFocus();
    expect(screen.getByRole("heading", { name: word.hangul })).toBeVisible();
    expect(input).toHaveAttribute("readonly");
    expect(readReviewCards(program).cards[word.id]).toBeUndefined();
    const rating = screen.getByRole("button", { name: "Đã nhớ 3 ngày" });
    fireEvent.click(rating);
    fireEvent.click(rating);
    expect(readReviewCards(program).cards[word.id]?.reviews).toBe(1);
    view.unmount();
    render(<FlashcardStudy program={program} words={[word]} />);
    expect(await screen.findByRole("button", { name: "Bắt đầu ôn" })).toBeDisabled();
  });
  it("gõ khác từ trên thẻ hiện phản hồi, đổi thẻ xóa câu gõ và vẫn dùng lịch ôn cũ", async () => {
    const program = "flash-typing-next";
    const next = { ...word, id: "v2", hangul: "사회", meaning_vi: "xã hội" };
    render(<FlashcardStudy program={program} words={[word, next]} />);
    fireEvent.change(await screen.findByLabelText("Cách ôn flashcard"), {
      target: { value: "typing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu ôn 2 thẻ" }));
    fireEvent.change(screen.getByLabelText("Gõ từ tiếng Hàn"), { target: { value: "경재" } });
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra từ" }));
    expect(screen.getByText(/Chưa khớp chính tả/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Chưa nhớ 10 phút" }));
    expect(screen.getByRole("heading", { name: next.meaning_vi })).toBeVisible();
    expect(screen.getByLabelText("Gõ từ tiếng Hàn")).toHaveValue("");
    expect(screen.getByLabelText("Gõ từ tiếng Hàn")).toHaveFocus();
    expect(readReviewCards(program).cards[word.id]?.rating).toBe("again");
    fireEvent.click(screen.getByRole("button", { name: "Kết thúc phiên" }));
    expect(readReviewCards(program).cards[next.id]).toBeUndefined();
  });
  it("từ được giao cho phép chọn gõ, xem từ không tự lưu; vẫn báo lỗi lưu trữ khi đánh giá", async () => {
    const program = "flash-typing-target";
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    render(<FlashcardStudy program={program} words={[word]} targeted />);
    fireEvent.change(await screen.findByLabelText("Cách ôn flashcard"), {
      target: { value: "typing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xem từ để học lại" }));
    expect(screen.getByText(/Bạn đã xem từ để học lại/)).toBeVisible();
    expect(readReviewCards(program).cards[word.id]).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Chưa nhớ 10 phút" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Không lưu được lịch ôn");
    expect(readReviewCards(program).cards[word.id]?.reviews).toBe(1);
  });
  it("ôn trực tiếp từ được giao dù chưa đến hạn và quay về lộ trình", async () => {
    const program = "flash-plan-target";
    rateWord(program, word.id, "easy");
    render(<FlashcardStudy program={program} words={[word]} targeted />);
    expect(screen.queryByText(word.meaning_vi)).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Hiện nghĩa" }));
    fireEvent.click(screen.getByRole("button", { name: "Chưa nhớ 10 phút" }));
    expect(readReviewCards(program).cards[word.id]?.reviews).toBe(2);
    expect(screen.getByRole("link", { name: "Về lộ trình" })).toHaveAttribute(
      "href",
      `/${program}/lo-trinh`,
    );
  });
  it("ẩn nghĩa trước khi lật, ghi một lượt, khôi phục lịch sau khi mở lại", async () => {
    const view = render(<FlashcardStudy program="flash-flow" words={[word]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu ôn 1 thẻ" }));
    expect(screen.queryByText("nền kinh tế")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hiện nghĩa" }));
    expect(screen.getByText("nền kinh tế")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Đã nhớ 3 ngày" }));
    expect(readReviewCards("flash-flow").cards.v1?.reviews).toBe(1);
    expect(screen.getByText(/Đã ôn 1 thẻ/)).toBeVisible();
    view.unmount();
    render(<FlashcardStudy program="flash-flow" words={[word]} />);
    expect(await screen.findByRole("button", { name: "Bắt đầu ôn" })).toBeDisabled();
  });
  it("ghi bị chặn vẫn cập nhật trong phiên và báo rõ", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    render(<FlashcardStudy program="flash-blocked" words={[word]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu ôn 1 thẻ" }));
    fireEvent.click(screen.getByRole("button", { name: "Hiện nghĩa" }));
    fireEvent.click(screen.getByRole("button", { name: "Chưa nhớ 10 phút" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Không lưu được lịch ôn");
    expect(readReviewCards("flash-blocked").cards.v1?.rating).toBe("again");
  });
  it("đọc thay đổi của tab khác và giữ các thẻ khi ghi tiếp", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeReviews(listener);
    rateWord("flash-tabs", "v1", "good", 1000);
    const key = "topikly:vocab-review:v1:flash-tabs";
    const saved = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify([...saved, { ...saved[0], wordId: "v2" }]));
    act(() => window.dispatchEvent(new StorageEvent("storage", { key })));
    rateWord("flash-tabs", "v3", "easy", 2000);
    expect(Object.keys(readReviewCards("flash-tabs").cards)).toEqual(["v1", "v2", "v3"]);
    expect(listener).toHaveBeenCalled();
    unsubscribe();
  });
});
