import { describe, expect, it } from "vitest";
import { buildStudyCalendar, type CalendarOptions } from "./calendar";
import { generateDays, type PlannerCatalog, type StudyPlan } from "./plan";

const plan: StudyPlan = {
  version: 1,
  createdAt: 1797000000000,
  program: "topik-ii",
  startDate: "2026-12-15",
  examDate: "2026-12-18",
  targetLevel: 3,
  minutesPerDay: 15,
  weakTypeCodes: [],
  completed: {},
};
const catalog: PlannerCatalog = {
  levels: [{ level: 3, label: "3급" }],
  resources: [
    { id: "v1", kind: "vocab", title: "경제 — kinh tế", href: "/v1", level: 3 },
    { id: "g1", kind: "grammar", title: "-느라고", href: "/g1", level: 3 },
  ],
};
const options: CalendarOptions = {
  time: "19:00",
  zone: "vietnam",
  reminder: false,
  now: Date.parse("2026-12-16T10:00:00Z"),
};
const unfold = (content: string) => content.replace(/\r\n /g, "");

describe("xuất lịch học iCalendar", () => {
  it("chỉ xuất các buổi sắp tới, đúng UTC và thời lượng nhiệm vụ thật", () => {
    const { content, count } = buildStudyCalendar(plan, catalog, options);
    expect(count).toBe(2);
    expect(content).toContain("DTSTART:20261216T120000Z\r\n");
    expect(content).toContain("DURATION:PT10M\r\n");
    expect(content).not.toContain("DTSTART:20261215");
    expect(content).not.toContain("DTSTART:20261218");
    expect(content).not.toContain("VALARM");
    expect(content).toContain("DTSTAMP:20261216T100000Z\r\n");
  });
  it("bỏ buổi đã qua giờ theo múi giờ được chọn, kể cả qua ngày UTC", () => {
    expect(buildStudyCalendar(plan, catalog, { ...options, zone: "korea" }).count).toBe(1);
    const result = buildStudyCalendar(plan, catalog, {
      ...options,
      time: "00:15",
      now: Date.parse("2026-12-15T18:00Z"),
    });
    expect(result.content).toContain("DTSTART:20261216T171500Z");
    expect(result.count).toBe(1);
  });
  it("bỏ nhiệm vụ đã xong, không thay kế hoạch hoặc thêm phiên học bù", () => {
    const days = generateDays(plan, catalog);
    const completed = Object.fromEntries(days[1]!.tasks.map((task) => [task.taskId, "2026-12-16"]));
    const pending = {
      ...plan,
      completed,
      catchUp: {
        day: "2026-12-16",
        startedAt: options.now,
        minutes: 15 as const,
        taskIds: [days[0]!.tasks[0]!.taskId],
      },
    };
    const before = structuredClone(pending);
    expect(buildStudyCalendar(pending, catalog, options).count).toBe(1);
    expect(pending).toEqual(before);
    expect(buildStudyCalendar(plan, { ...catalog, resources: [] }, options).count).toBe(0);
  });
  it("UID ổn định theo kế hoạch/ngày, không phụ thuộc giờ, nhắc hoặc thời điểm tải", () => {
    const first = unfold(buildStudyCalendar(plan, catalog, options).content).match(/^UID:.*$/gm);
    const second = unfold(
      buildStudyCalendar(plan, catalog, {
        ...options,
        time: "20:00",
        reminder: true,
        now: options.now + 1000,
      }).content,
    ).match(/^UID:.*$/gm);
    expect(first).toEqual(second);
    expect(first).toHaveLength(2);
    expect(new Set(first).size).toBe(2);
    expect(
      unfold(
        buildStudyCalendar({ ...plan, createdAt: plan.createdAt! + 1 }, catalog, options).content,
      ).match(/^UID:.*$/gm),
    ).not.toEqual(first);
  });
  it("nhắc trước 10 phút chỉ xuất khi người học chọn", () => {
    const { content, count } = buildStudyCalendar(plan, catalog, { ...options, reminder: true });
    expect(content.match(/BEGIN:VALARM/g)).toHaveLength(count);
    expect(content.match(/TRIGGER:-PT10M/g)).toHaveLength(count);
    expect(content).toContain("ACTION:DISPLAY");
    expect(content).not.toContain("ATTENDEE");
  });
  it("escape ký tự đặc biệt, chặn chèn sự kiện và gấp dòng theo byte UTF-8", () => {
    const title = "한국어 tiếng Việt, dấu; \\ xuống\r\nBEGIN:VEVENT\n" + "경제한국어".repeat(30);
    const { content } = buildStudyCalendar(
      plan,
      { ...catalog, resources: [{ ...catalog.resources[0]!, title }] },
      options,
    );
    expect(content.match(/(?:^|\r\n)BEGIN:VEVENT\r\n/g)).toHaveLength(2);
    expect(unfold(content)).toContain("tiếng Việt\\, dấu\\; \\\\ xuống\\nBEGIN:VEVENT\\n");
    expect(unfold(content)).toContain("경제한국어".repeat(30));
    for (const line of content.split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(content.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(content.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("không chấp nhận giờ và múi giờ lạ", () => {
    for (const time of ["", "24:00", "19:60", "7:00", "19:00\nBEGIN:VEVENT"])
      expect(() => buildStudyCalendar(plan, catalog, { ...options, time })).toThrow();
    expect(() =>
      buildStudyCalendar(plan, catalog, { ...options, zone: "unknown" as CalendarOptions["zone"] }),
    ).toThrow();
  });
});
