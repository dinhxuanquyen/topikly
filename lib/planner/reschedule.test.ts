import { describe, expect, it } from "vitest";
import { addDays, generateDays, type PlannerCatalog, type StudyPlan } from "./plan";
import { reschedulePlan, samePlanSchedule } from "./reschedule";

const plan: StudyPlan = {
  version: 1,
  createdAt: 1000,
  program: "topik-ii",
  startDate: "2026-11-01",
  examDate: "2026-11-20",
  targetLevel: 3,
  minutesPerDay: 30,
  weakTypeCodes: ["R10"],
  completed: { "2026-11-02:vocab:v1": "2026-11-03" },
  catchUp: { day: "2026-11-03", startedAt: 2000, minutes: 15, taskIds: ["2026-11-02:vocab:v1"] },
};
const catalog: PlannerCatalog = {
  levels: [{ level: 3, label: "3급" }],
  resources: [
    { id: "v1", kind: "vocab", title: "경제", href: "/v1", level: 3 },
    { id: "g1", kind: "grammar", title: "-느라고", href: "/g1", level: 3 },
    { id: "R10", kind: "practice", title: "Đọc biểu đồ", href: "/r10", level: 3 },
  ],
};

describe("đổi ngày thi giữ tiến độ", () => {
  it("kéo dài chỉ thêm ngày cuối, giữ nguyên mã/nội dung ngày cũ, mốc tạo và phiên học bù", () => {
    const original = structuredClone(plan);
    const next = reschedulePlan(plan, "2026-12-01", "2026-11-03");
    const oldDays = generateDays(plan, catalog);
    expect(generateDays(next, catalog).slice(0, oldDays.length)).toEqual(oldDays);
    expect(next).toEqual({ ...plan, examDate: "2026-12-01" });
    expect(plan).toEqual(original);
  });
  it("rút ngắn rồi kéo dài lại khôi phục mọi dấu kể cả dấu ngoài khoảng đang hiện", () => {
    const extended = {
      ...plan,
      completed: { ...plan.completed, "2026-11-19:grammar:g1": "2026-11-19" },
    };
    const short = reschedulePlan(extended, "2026-11-10", "2026-11-03");
    expect(generateDays(short, catalog).at(-1)?.date).toBe("2026-11-09");
    const restored = reschedulePlan(short, extended.examDate, "2026-11-03");
    expect(restored).toEqual(extended);
    expect(generateDays(restored, catalog)).toEqual(generateDays(extended, catalog));
  });
  it("cho gia hạn lộ trình đã qua ngày thi, trong giới hạn ngày bắt đầu gốc", () => {
    expect(reschedulePlan(plan, "2026-12-10", "2026-12-01").examDate).toBe("2026-12-10");
    const max = addDays(plan.startDate, 366);
    expect(reschedulePlan(plan, max, "2026-12-01").examDate).toBe(max);
    expect(() => reschedulePlan(plan, addDays(max, 1), "2026-12-01")).toThrow(/366/);
    expect(() => reschedulePlan(plan, addDays(max, 1), max)).toThrow(/366/);
  });
  it("chặn ngày sai, hôm nay, quá khứ và kế hoạch không hợp lệ", () => {
    for (const day of ["", "not-a-date", "2026-02-30", "2026-11-03", "2026-11-02"])
      expect(() => reschedulePlan(plan, day, "2026-11-03")).toThrow();
    expect(() =>
      reschedulePlan({ ...plan, examDate: plan.startDate }, "2026-12-01", "2026-11-03"),
    ).toThrow();
    expect(() => reschedulePlan(plan, "2026-12-01", "bad")).toThrow();
    expect(reschedulePlan(plan, plan.examDate, "2026-11-03")).toBe(plan);
    expect(
      reschedulePlan({ ...plan, createdAt: undefined }, "2026-12-01", "2026-11-03").createdAt,
    ).toBeUndefined();
  });
  it("phân biệt cấu hình lịch bị thay, cho phép tiến độ và phiên học bù mới hơn", () => {
    expect(samePlanSchedule(plan, { ...plan, completed: {}, catchUp: undefined })).toBe(true);
    expect(
      samePlanSchedule(
        { ...plan, weakTypeCodes: ["R10", "L01"] },
        { ...plan, weakTypeCodes: ["L01", "R10", "R10"] },
      ),
    ).toBe(true);
    for (const patch of [
      { createdAt: 9999 },
      { examDate: "2026-11-21" },
      { startDate: "2026-11-02" },
      { minutesPerDay: 60 as const },
      { targetLevel: 4 },
      { weakTypeCodes: ["R01"] },
      { program: "other" },
    ])
      expect(samePlanSchedule(plan, { ...plan, ...patch })).toBe(false);
  });
});
