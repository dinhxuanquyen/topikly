import { z } from "zod";
import { recordSchema, type SyncRecord } from "./model";
import { planSchema } from "@/lib/planner/plan";

const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\w-]+$/)
  .refine((value) => !["__proto__", "constructor", "prototype"].includes(value));
const program = z.literal("topik-ii");
const time = z.number().finite().nonnegative();
const label = z.enum(["①", "②", "③", "④"]);
const skill = z.enum(["reading", "listening"]);
const kind = z.enum(["mini", "full", "hard", "ibt", "placement"]);
const meta = { program, questionId: id, type_code: id, skill };
const answer = z.object({
  ...meta,
  syncId: z.uuid().optional(),
  selectedLabel: label.nullable(),
  correct: z.boolean(),
  timeSpentMs: time,
  answeredAt: time,
});
const progress = z.object({
  ...meta,
  key: z.string(),
  answered: z.boolean(),
  lastSelected: label.nullable(),
  lastCorrect: z.boolean().nullable(),
  marked: z.boolean(),
  updatedAt: time,
});
const draft = z.object({
  key: z.string(),
  group: z.string(),
  program,
  kind,
  examId: id,
  startedAt: time,
  updatedAt: time,
  answers: z.record(id, label),
  marked: z.array(id).max(200),
  blockIndex: time,
  audioPlayed: z.array(id).optional(),
  writing: z
    .record(
      id,
      z.object({
        text: z.string().max(5000).optional(),
        blanks: z.record(z.string().max(10), z.string().max(5000)).optional(),
      }),
    )
    .optional(),
});
const writing = z.object({
  essay: z.string().max(5000),
  blanks: z.record(z.string().max(10), z.string().max(5000)),
  checked: z.array(id).max(100),
  selfScore: z.number().min(0).max(100).optional(),
  savedAt: time,
});
const review = z.object({
  program,
  card: z.object({
    wordId: id,
    dueAt: time,
    lastReviewedAt: time,
    intervalDays: z.number().min(0).max(365),
    reviews: z.number().int().positive(),
    rating: z.enum(["again", "hard", "good", "easy"]),
  }),
});
const breakdown = z.object({
  code: z.string(),
  name_vi: z.string(),
  correct: time,
  total: time,
  type_codes: z.array(z.string()),
});
const level = z.looseObject({
  level: z.number().nullable(),
  label: z.string(),
  compared_score: time,
  total_max_score: time,
  is_estimate: z.boolean(),
});
const examResult = z.looseObject({
  examId: id,
  program,
  kind,
  title: z.string(),
  submittedAt: time,
  timedOut: z.boolean(),
  total_score: time,
  total_max_score: time,
  level: level.nullable(),
  sections: z.array(
    z.object({ skill, correct: time, total: time, unanswered: time, score: time, max_score: time }),
  ),
  by_type_group: z.array(breakdown),
  by_subskill: z.array(breakdown),
  questions: z.array(
    z.looseObject({
      questionId: id,
      correct: z.boolean(),
      selectedLabel: label.nullable(),
      correctLabel: label,
      explanation_vi: z.string(),
      number: time,
      skill,
      type_code: id,
      type_group: z.string(),
      subskill: z.string(),
      choices: z.array(z.looseObject({ label, correct: z.boolean() })),
    }),
  ),
});
const result = z.looseObject({
  examKey: z.string(),
  group: z.string(),
  program,
  kind,
  examId: id,
  submittedAt: time,
  score: time,
  maxScore: time,
  levelLabel: z.string(),
  isEstimate: z.boolean(),
  result: examResult,
  selfPoints: z.record(id, time).optional(),
});

/** Kiểm tra dữ liệu cá nhân trước khi phục hồi; không coi đây là điểm thi do server chứng thực. */
export function validateRecord(raw: unknown): SyncRecord {
  const record = recordSchema.parse(raw);
  if (new TextEncoder().encode(JSON.stringify(record.value)).length > 512 * 1024)
    throw new Error("Một bản ghi tiến độ vượt giới hạn 512 KB.");
  const [type, ...parts] = record.key.split(":");
  if (parts.some((part) => !part || ["__proto__", "constructor", "prototype"].includes(part)))
    throw new Error("Khoá đồng bộ không hợp lệ.");
  if (record.value === null) return record;
  let expected: string;
  switch (type) {
    case "answer": {
      const value = answer.parse(record.value);
      if (parts.length !== 1) throw new Error("Khoá lượt học không hợp lệ.");
      if (value.syncId && value.syncId !== parts[0]) throw new Error("Id lượt học không khớp.");
      return record;
    }
    case "progress": {
      const value = progress.parse(record.value);
      expected = `${value.program}:${value.questionId}`;
      if (value.key !== expected) throw new Error("Khoá câu hỏi không khớp.");
      break;
    }
    case "exam-draft": {
      const value = draft.parse(record.value);
      expected = `${value.program}:${value.kind}:${value.examId}`;
      if (value.key !== expected || value.group !== `${value.program}:${value.kind}`)
        throw new Error("Khoá nháp đề không khớp.");
      break;
    }
    case "exam-result": {
      const value = result.parse(record.value);
      expected = `${value.program}:${value.kind}:${value.examId}:${value.submittedAt}`;
      if (
        value.examKey !== `${value.program}:${value.kind}:${value.examId}` ||
        value.group !== `${value.program}:${value.kind}` ||
        value.result.examId !== value.examId ||
        value.result.program !== value.program ||
        value.result.kind !== value.kind ||
        value.result.submittedAt !== value.submittedAt
      )
        throw new Error("Khoá kết quả không khớp.");
      break;
    }
    case "known": {
      const value = z.object({ program, id }).parse(record.value);
      expected = `${value.program}:${value.id}`;
      break;
    }
    case "review": {
      const value = review.parse(record.value);
      expected = `${value.program}:${value.card.wordId}`;
      break;
    }
    case "plan": {
      const value = planSchema.parse(record.value);
      program.parse(value.program);
      expected = value.program;
      break;
    }
    case "writing": {
      writing.parse(record.value);
      program.parse(parts[0]);
      id.parse(parts[1]);
      expected = `${parts[0]}:${parts[1]}`;
      break;
    }
    default:
      throw new Error("Loại dữ liệu đồng bộ không được hỗ trợ.");
  }
  if (parts.join(":") !== expected) throw new Error("Khoá đồng bộ không khớp dữ liệu.");
  return record;
}
