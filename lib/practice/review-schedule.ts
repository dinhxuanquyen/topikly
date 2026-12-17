import type { AnswerRecord } from "@/components/practice/guest-stats";
import type { ExamResultRecord } from "@/components/exam/exam-state";
import type { ReviewItem } from "./review";

const DAY = 86_400_000;
export const QUESTION_REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;
interface Attempt {
  at: number;
  correct: boolean;
}
export interface ScheduledQuestion extends ReviewItem {
  dueAt: number;
  lastAttemptAt: number;
  lastCorrect: boolean;
  spacedCorrect: number;
  mistakes: number;
}

/** Lịch suy từ lịch sử hiện có; không coi các lần đúng liên tiếp ngay sau lời giải là ôn cách quãng. */
export function questionReviewSchedule(
  program: string,
  catalog: readonly ReviewItem[],
  answers: readonly AnswerRecord[],
  exams: readonly ExamResultRecord[],
  now: number,
): ScheduledQuestion[] {
  if (!Number.isFinite(now) || now < 0) return [];
  const items = new Map(catalog.map((item) => [item.id, item]));
  const attempts = new Map<string, Attempt[]>();
  const add = (id: string, at: number, correct: boolean) => {
    if (!items.has(id) || !Number.isFinite(at) || at < 0 || at > now) return;
    const rows = attempts.get(id) ?? [];
    rows.push({ at, correct });
    attempts.set(id, rows);
  };
  for (const answer of answers)
    if (answer.program === program)
      add(answer.questionId, answer.answeredAt, answer.correct && answer.selectedLabel !== null);
  for (const exam of exams) {
    if (exam.program !== program) continue;
    for (const question of exam.result.questions)
      add(
        question.questionId,
        exam.submittedAt,
        question.correct && question.selectedLabel !== null,
      );
  }
  const result: ScheduledQuestion[] = [];
  for (const [id, rows] of attempts) {
    // Cùng thời điểm có kết quả trái nhau: giữ kết quả sai ở cuối, tránh giãn lịch nhầm.
    const ordered = rows.toSorted((a, b) => a.at - b.at || Number(b.correct) - Number(a.correct));
    const seen = new Set<string>();
    let spacedCorrect = 0;
    let mistakes = 0;
    let lastQualified: number | null = null;
    let dueAt = 0;
    let last: Attempt | null = null;
    for (const attempt of ordered) {
      const key = `${attempt.at}:${attempt.correct}`;
      if (seen.has(key)) continue;
      seen.add(key);
      last = attempt;
      if (!attempt.correct) {
        mistakes += 1;
        spacedCorrect = 0;
        lastQualified = null;
        dueAt = attempt.at;
      } else if (
        lastQualified === null ||
        (attempt.at - lastQualified >= DAY && attempt.at >= dueAt)
      ) {
        spacedCorrect += 1;
        lastQualified = attempt.at;
        dueAt = attempt.at + QUESTION_REVIEW_INTERVALS[Math.min(spacedCorrect - 1, 4)]! * DAY;
      }
    }
    if (last)
      result.push({
        ...items.get(id)!,
        dueAt,
        lastAttemptAt: last.at,
        lastCorrect: last.correct,
        spacedCorrect,
        mistakes,
      });
  }
  return result.sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id));
}

/** Trong các câu đến hạn: sai gần nhất trước, rồi lỗi lặp nhiều, rồi hạn cũ nhất. */
export function dueQuestionReviews(
  schedule: readonly ScheduledQuestion[],
  now: number,
  filter: { skill: string; type: string } = { skill: "", type: "" },
): ScheduledQuestion[] {
  return schedule
    .filter(
      (item) =>
        item.dueAt <= now &&
        (!filter.skill || item.skill === filter.skill) &&
        (!filter.type || item.type_code === filter.type),
    )
    .toSorted(
      (a, b) =>
        Number(a.lastCorrect) - Number(b.lastCorrect) ||
        b.mistakes - a.mistakes ||
        a.dueAt - b.dueAt ||
        a.id.localeCompare(b.id),
    );
}
