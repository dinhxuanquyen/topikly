import { describe, expect, it } from "vitest";
import { matchesReviewSearch } from "./review-search";

const item = {
  id: "q-doc-01",
  type_code: "R10",
  skill: "reading" as const,
  title: "Đọc biểu đồ 경제",
  examTitle: "Mini Đọc số 2",
  examNumber: 12,
};

describe("tìm trong sổ câu", () => {
  it("khớp mã, tiếng Việt không dấu, chữ hoa và nhiều từ trên các trường", () => {
    for (const query of ["", "  ", "Q-DOC-01", "doc BIEU do", "mini r10 cau 12", "경제"])
      expect(matchesReviewSearch(item, query)).toBe(true);
    expect(matchesReviewSearch(item, "doc nghe")).toBe(false);
  });
  it("chấp nhận Unicode tổ hợp tiếng Việt và Hangul mà không đổi ý nghĩa", () => {
    expect(matchesReviewSearch(item, "Đọc".normalize("NFD"))).toBe(true);
    expect(matchesReviewSearch(item, "경제".normalize("NFD"))).toBe(true);
    expect(matchesReviewSearch(item, "경기")).toBe(false);
  });
  it("coi ký tự đặc biệt là chữ thường, không thực thi biểu thức chính quy", () => {
    expect(matchesReviewSearch(item, ".*")).toBe(false);
    expect(matchesReviewSearch(item, "[")).toBe(false);
    expect(matchesReviewSearch({ ...item, title: "Dạng (1)" }, "(1)")).toBe(true);
  });
  it("metadata đề là tùy chọn; tìm không làm đổi thứ tự ưu tiên hoặc dữ liệu", () => {
    const items = [
      item,
      { id: "l1", type_code: "L01", skill: "listening" as const, title: "Hội thoại" },
    ];
    expect(items.filter((row) => matchesReviewSearch(row, "nghe"))).toEqual([items[1]]);
    expect(items.filter((row) => matchesReviewSearch(row, ""))).toEqual(items);
    expect(matchesReviewSearch(items[1]!, "undefined")).toBe(false);
  });
});
