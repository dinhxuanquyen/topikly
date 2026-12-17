import { describe, expect, it } from "vitest";
import type { AnswerRecord } from "@/components/practice/guest-stats";
import { toResultRecord } from "@/components/exam/exam-state";
import { RESULT } from "@/components/exam/test-fixtures";
import type { ReviewItem } from "./review";
import { dueQuestionReviews, questionReviewSchedule } from "./review-schedule";

const DAY = 86_400_000;
const base = Date.parse("2026-11-01T12:00:00Z");
const catalog: ReviewItem[] = [
  { id: "r1", type_code: "R01", skill: "reading", title: "Đọc" },
  { id: "r2", type_code: "R02", skill: "reading", title: "Đọc tiếp" },
  { id: "l1", type_code: "L01", skill: "listening", title: "Nghe" },
];
function answer(id: string, at: number, correct: boolean): AnswerRecord {
  return {
    program: "topik-ii",
    questionId: id,
    type_code: "R01",
    skill: "reading",
    selectedLabel: "①",
    correct,
    answeredAt: at,
    timeSpentMs: 1000,
  };
}
const schedule = (answers: AnswerRecord[], now = base + 365 * DAY) =>
  questionReviewSchedule("topik-ii", catalog, answers, [], now);

describe("lịch ôn câu hỏi", () => {
  it("sai/bỏ trống đến hạn ngay; đúng lần đầu hẹn sau 24 giờ", () => {
    const rows = schedule(
      [
        answer("r1", base, false),
        answer("r2", base, true),
        { ...answer("l1", base, true), selectedLabel: null },
      ],
      base,
    );
    expect(dueQuestionReviews(rows, base).map((row) => row.id)).toEqual(["l1", "r1"]);
    expect(rows.find((row) => row.id === "r2")).toMatchObject({
      dueAt: base + DAY,
      spacedCorrect: 1,
      mistakes: 0,
    });
    expect(dueQuestionReviews(rows, base + DAY).map((row) => row.id)).toContain("r2");
  });
  it("làm đúng trước hạn không tăng bậc hoặc đẩy lùi thời điểm đã hẹn", () => {
    const first = answer("r1", base, true);
    let rows = schedule([
      first,
      answer("r1", base + 1000, true),
      answer("r1", base + DAY - 1, true),
    ]);
    expect(rows[0]).toMatchObject({ spacedCorrect: 1, dueAt: base + DAY });
    rows = schedule([first, answer("r1", base + DAY, true), answer("r1", base + 2 * DAY, true)]);
    expect(rows[0]).toMatchObject({ spacedCorrect: 2, dueAt: base + 4 * DAY });
  });
  it("các lần đúng khi đến hạn giãn 1/3/7/14/30 ngày, tối đa 30 ngày", () => {
    const attempts: AnswerRecord[] = [];
    let at = base;
    for (const days of [1, 3, 7, 14, 30, 30]) {
      attempts.push(answer("r1", at, true));
      expect(schedule(attempts, at)[0]!.dueAt).toBe(at + days * DAY);
      at += days * DAY;
    }
  });
  it("sai trở lại đặt về ôn ngay và lần đúng tiếp theo bắt đầu lại một ngày", () => {
    const attempts = [
      answer("r1", base, true),
      answer("r1", base + DAY, true),
      answer("r1", base + 2 * DAY, false),
    ];
    expect(schedule(attempts)[0]).toMatchObject({
      dueAt: base + 2 * DAY,
      spacedCorrect: 0,
      mistakes: 1,
    });
    expect(schedule([...attempts, answer("r1", base + 2 * DAY + 1000, true)])[0]).toMatchObject({
      dueAt: base + 3 * DAY + 1000,
      spacedCorrect: 1,
      mistakes: 1,
    });
  });
  it("hợp nhất đề và luyện theo thời gian, không phụ thuộc thứ tự mảng hoặc đổi điểm Viết", () => {
    const exam = toResultRecord({
      ...RESULT,
      submittedAt: base,
      questions: [
        { ...RESULT.questions[0]!, questionId: "r1", selectedLabel: "①", correct: false },
      ],
    });
    const practice = answer("r1", base + 1000, true);
    const rows = questionReviewSchedule(
      "topik-ii",
      catalog,
      [practice],
      [exam, { ...exam, selfScored: true }],
      base + DAY,
    );
    expect(rows[0]).toMatchObject({ mistakes: 1, spacedCorrect: 1, dueAt: base + DAY + 1000 });
    expect(
      schedule([answer("r1", base + DAY, true), answer("r1", base, true)])[0]!.spacedCorrect,
    ).toBe(2);
  });
  it("bỏ câu đã xóa, chương trình khác, dữ liệu thời gian lỗi/tương lai, không thay lịch sử", () => {
    const attempts = [
      answer("gone", base, false),
      { ...answer("r1", base, false), program: "other" },
      answer("r1", NaN, false),
      answer("r1", base + DAY, false),
      answer("r2", base, true),
    ];
    const original = structuredClone(attempts);
    expect(schedule(attempts, base).map((row) => row.id)).toEqual(["r2"]);
    expect(attempts).toEqual(original);
    expect(schedule(attempts, NaN)).toEqual([]);
  });
  it("loại lượt trùng; cùng thời điểm trái kết quả giữ sai để không giãn nhầm", () => {
    const wrong = answer("r1", base, false);
    expect(schedule([wrong, { ...wrong }, answer("r1", base, true)])[0]).toMatchObject({
      mistakes: 1,
      spacedCorrect: 0,
      dueAt: base,
      lastCorrect: false,
    });
  });
  it("ưu tiên sai ở lần gần nhất, lỗi lặp nhiều, rồi hạn cũ; lọc kỹ năng và dạng", () => {
    const rows = schedule(
      [
        answer("r1", base, false),
        answer("r2", base + 1, false),
        answer("r2", base + 2, false),
        answer("l1", base - DAY, true),
      ],
      base + DAY,
    );
    expect(dueQuestionReviews(rows, base + DAY).map((row) => row.id)).toEqual(["r2", "r1", "l1"]);
    expect(
      dueQuestionReviews(rows, base + DAY, { skill: "listening", type: "" }).map((row) => row.id),
    ).toEqual(["l1"]);
    expect(
      dueQuestionReviews(rows, base + DAY, { skill: "reading", type: "R01" }).map((row) => row.id),
    ).toEqual(["r1"]);
  });
});
