"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { buttonVariants } from "@/components/ui/button";
import { subscribeClock } from "@/components/progress/use-clock";
import { buildStudyCalendar, CALENDAR_ZONES, type CalendarZone } from "@/lib/planner/calendar";
import type { PlannerCatalog, StudyPlan } from "@/lib/planner/plan";

const fieldClass =
  "mt-1 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function CalendarExport({ plan, catalog }: { plan: StudyPlan; catalog: PlannerCatalog }) {
  const [time, setTime] = useState("19:00");
  const [zone, setZone] = useState<CalendarZone>("vietnam");
  const [reminder, setReminder] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const now = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 60_000) * 60_000,
    () => 0,
  );
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const preview =
    now && validTime ? buildStudyCalendar(plan, catalog, { time, zone, reminder, now }) : null;

  function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    setError("");
    try {
      // Tính lại khi bấm để loại buổi vừa qua giờ và dùng tiến độ đang hiển thị.
      const calendar = buildStudyCalendar(plan, catalog, { time, zone, reminder, now: Date.now() });
      if (!calendar.count) {
        setError(
          "Không còn buổi học sắp tới để xuất. Các buổi đã qua giờ hoặc đã hoàn thành được bỏ qua.",
        );
        return;
      }
      const url = URL.createObjectURL(
        new Blob([calendar.content], { type: "text/calendar;charset=utf-8" }),
      );
      const link = document.createElement("a");
      try {
        link.href = url;
        link.download = `topikly-${plan.program.replace(/[^a-z0-9-]/gi, "-")}.ics`;
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setStatus(
        `Đã tạo tệp ${calendar.count} buổi học. Hãy mở hoặc nhập tệp vào ứng dụng lịch của bạn.`,
      );
    } catch {
      setError(
        "Chưa tạo được tệp lịch. Kiểm tra giờ học và thử lại trên trình duyệt hỗ trợ tải tệp.",
      );
    }
  }

  return (
    <details className="rounded-2xl bg-surface p-4 md:p-6">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold focus-visible:rounded focus-visible:outline-2 focus-visible:outline-ring">
        Thêm lịch học vào lịch cá nhân
      </summary>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Tải tệp .ics để nhập vào Google Calendar, Outlook hoặc Apple Calendar. Mỗi ngày có một buổi,
        chỉ gồm nhiệm vụ chưa hoàn thành và giờ bắt đầu còn ở phía trước.
      </p>
      <form className="mt-4 space-y-4" onSubmit={download}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Giờ bắt đầu học
            <input
              type="time"
              required
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
                setStatus("");
                setError("");
              }}
              className={fieldClass}
            />
          </label>
          <label className="text-sm font-semibold">
            Múi giờ học
            <select
              value={zone}
              onChange={(event) => {
                setZone(event.target.value as CalendarZone);
                setStatus("");
                setError("");
              }}
              className={fieldClass}
            >
              {Object.entries(CALENDAR_ZONES).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={reminder}
            onChange={(event) => {
              setReminder(event.target.checked);
              setStatus("");
            }}
            className="size-5 accent-primary"
          />
          Nhắc trước buổi học 10 phút trong ứng dụng lịch
        </label>
        <p className="text-sm tabular-nums" aria-live="polite">
          {preview
            ? `${preview.count} buổi học sắp tới · ${time} · ${CALENDAR_ZONES[zone].label}`
            : "Chọn giờ học để xem số buổi có thể xuất."}
        </p>
        {preview && !preview.count && (
          <p className="text-sm text-muted-foreground">
            Không còn buổi học phù hợp. Bạn có thể chọn giờ muộn hơn hoặc điều chỉnh lộ trình.
          </p>
        )}
        <button
          type="submit"
          disabled={!preview?.count}
          className={buttonVariants({ variant: "outline", className: "min-h-11 px-4" })}
        >
          Tải lịch học (.ics)
        </button>
        {status && (
          <p role="status" className="text-sm">
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        Đây là bản chụp lịch gốc, không gồm phiên học bù. Tiến độ và giờ học không đồng bộ ngược từ
        lịch. Khi đổi lộ trình, hãy xóa lịch đã nhập trước khi nhập lại để tránh trùng. Việc nhắc
        học phụ thuộc cài đặt thông báo của ứng dụng lịch.
      </p>
    </details>
  );
}
