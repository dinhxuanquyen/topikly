import { generateDays, isDateKey, type PlannerCatalog, type StudyPlan } from "./plan";

export const CALENDAR_ZONES = {
  vietnam: { label: "Việt Nam (UTC+7)", offset: 7 },
  korea: { label: "Hàn Quốc (UTC+9)", offset: 9 },
} as const;
export type CalendarZone = keyof typeof CALENDAR_ZONES;

export interface CalendarOptions {
  time: string;
  zone: CalendarZone;
  reminder: boolean;
  now: number;
}

function escapeText(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/** RFC 5545: mỗi dòng vật lý tối đa 75 byte, không cắt giữa ký tự UTF-8. */
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let result = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

function utcStamp(time: number) {
  return new Date(time)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/** Tệp tải về là bản chụp các buổi sắp tới, không phải đăng ký lịch/đồng bộ hai chiều. */
export function buildStudyCalendar(
  plan: StudyPlan,
  catalog: PlannerCatalog,
  options: CalendarOptions,
) {
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(options.time) ||
    !Object.hasOwn(CALENDAR_ZONES, options.zone) ||
    !Number.isFinite(options.now) ||
    !isDateKey(plan.startDate) ||
    !isDateKey(plan.examDate)
  )
    throw new Error("Chọn giờ học và múi giờ hợp lệ.");

  const [hour, minute] = options.time.split(":").map(Number);
  const offset = CALENDAR_ZONES[options.zone].offset;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Topikly//Lich hoc//VI",
    "CALSCALE:GREGORIAN",
  ];
  let count = 0;
  for (const day of generateDays(plan, catalog)) {
    const tasks = day.tasks.filter((task) => !plan.completed[task.taskId]);
    if (!tasks.length) continue;
    const [year, month, date] = day.date.split("-").map(Number);
    const start = Date.UTC(year!, month! - 1, date!, hour! - offset, minute!);
    if (start <= options.now) continue;
    const duration = tasks.reduce((sum, task) => sum + task.minutes, 0);
    const summary = `Topikly · ${plan.program.toUpperCase()} · Ôn cấp ${plan.targetLevel}`;
    const description = [
      `Lộ trình ngày ${day.date} · ${duration} phút dự kiến.`,
      ...tasks.map((task) => `• ${task.title} (${task.minutes} phút)`),
      "Mở Topikly → Lộ trình để học và ghi nhận tiến độ.",
      "Bản chụp lúc xuất; thay đổi trên Topikly không tự cập nhật lịch này.",
    ].join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${encodeURIComponent(`${plan.program}:${plan.createdAt ?? plan.startDate}:${day.date}`)}@topikly`,
      `DTSTAMP:${utcStamp(options.now)}`,
      `DTSTART:${utcStamp(start)}`,
      `DURATION:PT${duration}M`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      "CLASS:PRIVATE",
      "TRANSP:OPAQUE",
    );
    if (options.reminder)
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER:-PT10M",
        `DESCRIPTION:${escapeText(summary)}`,
        "END:VALARM",
      );
    lines.push("END:VEVENT");
    count += 1;
  }
  lines.push("END:VCALENDAR");
  return { content: `${lines.map(foldLine).join("\r\n")}\r\n`, count };
}
