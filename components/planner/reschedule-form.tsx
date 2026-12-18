"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  addDays,
  dateKey,
  generateDays,
  type PlannerCatalog,
  type StudyPlan,
} from "@/lib/planner/plan";
import { reschedulePlan, samePlanSchedule } from "@/lib/planner/reschedule";
import { readPlanForUpdate, writePlan } from "./plan-store";

export function RescheduleForm({
  plan,
  catalog,
  today,
  onCancel,
  onSaved,
}: {
  plan: StudyPlan;
  catalog: PlannerCatalog;
  today: string;
  onCancel: () => void;
  onSaved: (persisted: boolean) => void;
}) {
  const [baseline] = useState(plan);
  const [examDate, setExamDate] = useState(plan.examDate);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const min = addDays(today > baseline.startDate ? today : baseline.startDate, 1);
  const max = addDays(baseline.startDate, 366);
  let candidate: StudyPlan | null = null;
  let invalid = "";
  try {
    candidate = reschedulePlan(baseline, examDate, today);
  } catch (error) {
    invalid = error instanceof Error ? error.message : "Chọn ngày thi hợp lệ.";
  }
  const oldDays = generateDays(baseline, catalog);
  const newDays = candidate ? generateDays(candidate, catalog) : [];
  const delta = newDays.length - oldDays.length;
  const tasks = newDays.flatMap((day) => day.tasks);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const latest = readPlanForUpdate(baseline.program).plan;
      if (!latest || !samePlanSchedule(baseline, latest)) {
        setError(
          "Lộ trình đã thay đổi ở nơi khác. Đóng biểu mẫu rồi mở lại hoặc tải lại trang trước khi đổi ngày thi.",
        );
        return;
      }
      const updated = reschedulePlan(latest, examDate, dateKey(new Date()));
      if (updated.examDate === latest.examDate) return;
      onSaved(writePlan(baseline.program, updated));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Chưa đổi được ngày thi. Hãy thử lại.");
    }
  }

  return (
    <section
      id="reschedule-panel"
      aria-labelledby="reschedule-heading"
      className="rounded-2xl bg-surface p-4 md:p-6"
    >
      <h2
        id="reschedule-heading"
        ref={heading}
        tabIndex={-1}
        className="rounded text-xl font-semibold focus-visible:outline-2 focus-visible:outline-ring"
      >
        Đổi ngày thi, giữ tiến độ
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Giữ ngày bắt đầu, cấp mục tiêu, số phút/ngày và các dấu hoàn thành. Chỉ thêm hoặc bớt ngày ở
        cuối lịch; các ngày học cũ không bị dồn lại.
      </p>
      <form onSubmit={save} className="mt-4 space-y-4">
        <label className="block text-sm font-semibold">
          Ngày thi mới
          <input
            type="date"
            required
            disabled={max < min}
            min={min}
            max={max}
            value={examDate}
            onChange={(event) => {
              setExamDate(event.target.value);
              setError("");
            }}
            className="mt-2 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        {max >= min && (
          <p className="text-sm text-muted-foreground">
            Ngày mới từ {min} đến {max}. Giới hạn 366 ngày tính từ ngày bắt đầu của kế hoạch hiện
            tại.
          </p>
        )}
        {max < min ? (
          <p className="text-sm">
            Lộ trình này đã hết khoảng thời gian có thể kéo dài. Bạn có thể dùng Đổi mục tiêu để tạo
            kế hoạch mới; bài làm và kết quả thi vẫn được giữ.
          </p>
        ) : candidate ? (
          <div role="status" className="space-y-3">
            <p>
              {delta > 0
                ? `Thêm ${delta} ngày ở cuối lịch.`
                : delta < 0
                  ? `Bớt ${-delta} ngày ở cuối lịch.`
                  : "Chọn ngày khác để xem thay đổi."}
            </p>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-muted-foreground">Ngày ôn sau thay đổi</dt>
                <dd className="mt-1 text-2xl tabular-nums">{newDays.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Nhiệm vụ trong lịch mới</dt>
                <dd className="mt-1 text-2xl tabular-nums">{tasks.length}</dd>
              </div>
            </dl>
            {delta < 0 && (
              <p className="text-sm leading-6 text-muted-foreground">
                Các ngày ngoài hạn mới không hiện trong lịch. Dấu hoàn thành của chúng vẫn được giữ
                để có thể khôi phục khi kéo dài lại.
              </p>
            )}
            {delta > 0 && baseline.examDate <= today && (
              <p className="text-sm leading-6 text-muted-foreground">
                Ngày thi cũ đã qua. Gia hạn giữ mốc bắt đầu, nên các ngày trong khoảng vừa qua cũng
                xuất hiện trong lịch và có thể cần học bù.
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{invalid}</p>
        )}
        <p className="text-sm leading-6 text-muted-foreground">
          Phiên học bù và lịch sử học được giữ. Tệp lịch .ics đã nhập vào lịch cá nhân không tự cập
          nhật; hãy xóa lịch cũ và xuất lại sau khi đổi ngày thi.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={!candidate || examDate === baseline.examDate || max < min}
            className={buttonVariants({ className: "min-h-11 px-4" })}
          >
            Lưu ngày thi mới
          </button>
          <button
            type="button"
            onClick={onCancel}
            className={buttonVariants({ variant: "outline", className: "min-h-11 px-4" })}
          >
            Giữ ngày thi hiện tại
          </button>
        </div>
      </form>
    </section>
  );
}
