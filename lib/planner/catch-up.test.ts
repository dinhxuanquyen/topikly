import { describe, expect, it } from "vitest";
import { activeCatchUp, overdueTasks, suggestCatchUp } from "./catch-up";
import { generateDays, parsePlan, type PlannerCatalog, type StudyPlan } from "./plan";

const plan: StudyPlan = {
  version: 1,
  program: "topik-ii",
  startDate: "2026-11-01",
  examDate: "2026-11-20",
  targetLevel: 3,
  minutesPerDay: 60,
  weakTypeCodes: [],
  completed: {},
};
const catalog: PlannerCatalog = {
  levels: [{ level: 3, label: "3급" }],
  resources: [
    ...[1, 2, 3].map((n) => ({
      id: `v${n}`,
      kind: "vocab" as const,
      title: `Từ ${n}`,
      href: `/v${n}`,
      level: 3,
    })),
    ...[1, 2, 3].map((n) => ({
      id: `g${n}`,
      kind: "grammar" as const,
      title: `Ngữ pháp ${n}`,
      href: `/g${n}`,
      level: 3,
    })),
    ...[1, 2].map((n) => ({
      id: `R0${n}`,
      kind: "practice" as const,
      title: `Đọc ${n}`,
      href: `/r${n}`,
      level: 3,
      questionIds: [`q${n}`],
    })),
    {
      id: "mini-1",
      kind: "mini_test",
      title: "Mini Đọc",
      href: "/mini-1",
      level: 3,
      durationMinutes: 40,
    },
  ],
};
describe("gợi ý học bù", () => {
  it("chọn bài cũ nhất trong quỹ học thêm, giữ taskId gốc và lịch gốc", () => {
    const original = generateDays(plan, catalog);
    const tasks = suggestCatchUp(plan, catalog, "2026-11-03", 15);
    expect(tasks.map((task) => task.taskId)).toEqual([
      "2026-11-01:vocab:v1",
      "2026-11-01:grammar:g1",
      "2026-11-02:vocab:v2",
    ]);
    expect(tasks.reduce((sum, task) => sum + task.minutes, 0)).toBe(15);
    expect(generateDays(plan, catalog)).toEqual(original);
    expect(plan.completed).toEqual({});
  });
  it("không dùng bài hoàn thành, bài tương lai, hoặc tài nguyên lặp hôm nay/giữa các ngày bù", () => {
    const current = generateDays(plan, catalog).find((day) => day.date === "2026-11-10")!;
    const doneId = "2026-11-01:grammar:g1";
    const tasks = suggestCatchUp(
      { ...plan, completed: { [doneId]: "2026-11-01" } },
      catalog,
      "2026-11-10",
      90,
    );
    expect(tasks.every((task) => task.scheduledDate < "2026-11-10" && task.taskId !== doneId)).toBe(
      true,
    );
    expect(
      tasks.every(
        (task) => !current.tasks.some((today) => today.kind === task.kind && today.id === task.id),
      ),
    ).toBe(true);
    expect(new Set(tasks.map((task) => `${task.kind}:${task.id}`)).size).toBe(tasks.length);
    expect(tasks.reduce((sum, task) => sum + task.minutes, 0)).toBeLessThanOrEqual(90);
  });
  it("không cắt nhỏ Mini test hoặc vượt quỹ thời gian", () => {
    const completed = Object.fromEntries(
      generateDays(plan, catalog)
        .filter((day) => day.date < "2026-11-07")
        .flatMap((day) => day.tasks.map((task) => [task.taskId, day.date])),
    );
    const pending = { ...plan, completed };
    expect(
      suggestCatchUp(pending, catalog, "2026-11-08", 30).some((task) => task.kind === "mini_test"),
    ).toBe(false);
    expect(
      suggestCatchUp(pending, catalog, "2026-11-08", 60).find((task) => task.kind === "mini_test")
        ?.minutes,
    ).toBe(40);
  });
  it("đối chiếu phiên đang học: bỏ tham chiếu lạ, ngày tương lai và bản đã hết ngày", () => {
    const current: StudyPlan = {
      ...plan,
      catchUp: {
        day: "2026-11-03",
        startedAt: 1,
        minutes: 30,
        taskIds: ["unknown", "2026-11-05:vocab:v2", "2026-11-01:vocab:v1", "2026-11-02:vocab:v2"],
      },
    };
    expect(activeCatchUp(current, catalog, "2026-11-03").map((task) => task.taskId)).toEqual([
      "2026-11-01:vocab:v1",
      "2026-11-02:vocab:v2",
    ]);
    expect(activeCatchUp(current, catalog, "2026-11-04")).toEqual([]);
    expect(activeCatchUp(current, { ...catalog, resources: [] }, "2026-11-03")).toEqual([]);
  });
  it("kho rỗng, ngày sai và quỹ không hỗ trợ cho kết quả rỗng", () => {
    expect(suggestCatchUp(plan, catalog, "2026-11-01", 15)).toEqual([]);
    expect(suggestCatchUp(plan, catalog, "2026-02-30", 15)).toEqual([]);
    expect(suggestCatchUp(plan, catalog, "2026-11-10", 1)).toEqual([]);
    expect(overdueTasks(plan, { ...catalog, resources: [] }, "2026-11-10")).toEqual([]);
  });
  it("kế hoạch cũ vẫn đọc được; phiên bị hỏng không được lưu", () => {
    expect(parsePlan(plan, plan.program)).toEqual(plan);
    const session = {
      day: "2026-11-03",
      startedAt: 1,
      minutes: 15,
      taskIds: ["2026-11-01:vocab:v1"],
    };
    expect(parsePlan({ ...plan, catchUp: session }, plan.program)?.catchUp).toEqual(session);
    for (const patch of [
      { day: "2026-02-30" },
      { startedAt: Infinity },
      { minutes: 5 },
      { taskIds: [] },
      { taskIds: ["same", "same"] },
    ])
      expect(parsePlan({ ...plan, catchUp: { ...session, ...patch } }, plan.program)).toBeNull();
  });
});
