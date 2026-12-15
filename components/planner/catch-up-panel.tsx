"use client";

import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { DAILY_MINUTES, type PlannerCatalog, type StudyPlan } from "@/lib/planner/plan";
import { activeCatchUp, overdueTasks, suggestCatchUp } from "@/lib/planner/catch-up";
import { readPlan, writePlan } from "./plan-store";
import { PlanTaskList } from "./task-list";

export function CatchUpPanel({
  program,
  plan,
  catalog,
  today,
}: {
  program: string;
  plan: StudyPlan;
  catalog: PlannerCatalog;
  today: string;
}) {
  const [minutes, setMinutes] = useState<(typeof DAILY_MINUTES)[number]>(15);
  const missed = overdueTasks(plan, catalog, today).filter((task) => !plan.completed[task.taskId]);
  const active = plan.catchUp?.day === today;
  const tasks = active
    ? activeCatchUp(plan, catalog, today)
    : suggestCatchUp(plan, catalog, today, minutes);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusAfterAction = useRef(false);
  useEffect(() => {
    if (!focusAfterAction.current) return;
    focusAfterAction.current = false;
    (heading.current ?? document.getElementById("daily-plan-heading"))?.focus();
  }, [active]);
  if (!missed.length && !active) return null;
  const duration = tasks.reduce((sum, task) => sum + task.minutes, 0);
  const done = tasks.filter((task) => plan.completed[task.taskId]).length;
  function start() {
    const latest = readPlan(program).plan;
    if (!latest) return;
    const selected = suggestCatchUp(latest, catalog, today, minutes);
    if (!selected.length) return;
    focusAfterAction.current = true;
    writePlan(program, {
      ...latest,
      catchUp: {
        day: today,
        startedAt: Date.now(),
        minutes,
        taskIds: selected.map((task) => task.taskId),
      },
    });
  }
  function finish() {
    const latest = readPlan(program).plan;
    if (!latest || latest.catchUp?.startedAt !== plan.catchUp?.startedAt) return;
    const next = { ...latest };
    delete next.catchUp;
    focusAfterAction.current = true;
    writePlan(program, next);
  }
  function toggle(id: string, checked: boolean) {
    const latest = readPlan(program).plan;
    if (
      !latest ||
      latest.catchUp?.startedAt !== plan.catchUp?.startedAt ||
      !activeCatchUp(latest, catalog, today).some((task) => task.taskId === id)
    )
      return;
    const completed = { ...latest.completed };
    if (checked) completed[id] = today;
    else delete completed[id];
    writePlan(program, { ...latest, completed });
  }
  return (
    <section aria-labelledby="catch-up-heading" className="rounded-2xl bg-surface p-4 md:p-6">
      <h2
        ref={heading}
        tabIndex={-1}
        id="catch-up-heading"
        className="text-xl font-bold focus-visible:rounded focus-visible:outline-2 focus-visible:outline-ring"
      >
        Học bù hôm nay
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Còn {missed.length} nhiệm vụ từ {new Set(missed.map((task) => task.scheduledDate)).size}{" "}
        ngày trước. Quỹ học bù là thời gian học thêm ngoài lịch hôm nay.
      </p>
      {!active && (
        <label className="mt-4 block max-w-xs text-sm font-semibold">
          Thời gian học bù
          <select
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value) as typeof minutes)}
            className="mt-1 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {DAILY_MINUTES.map((value) => (
              <option key={value} value={value}>
                {value} phút
              </option>
            ))}
          </select>
        </label>
      )}
      {tasks.length ? (
        <>
          <p className="mt-4 tabular-nums">
            {active
              ? `${done}/${tasks.length} nhiệm vụ học bù đã hoàn thành`
              : `${tasks.length} nhiệm vụ được gợi ý`}{" "}
            · {duration} phút dự kiến
          </p>
          <PlanTaskList
            program={program}
            tasks={tasks}
            completed={plan.completed}
            preview={!active}
            catchUp
            onToggle={toggle}
          />
          {active && done === tasks.length && (
            <p role="status" className="mb-4 text-mint-700">
              Đã hoàn thành phiên học bù. Các ngày học gốc đã được cập nhật.
            </p>
          )}
        </>
      ) : (
        <p className="my-4 text-sm text-muted-foreground">
          {active
            ? "Các bài trong phiên này không còn khả dụng. Kết thúc phiên để chọn lại."
            : "Chưa có bài học bù vừa thời gian và khác các bài của hôm nay. Bạn có thể tăng thời gian hoặc mở ngày còn thiếu phía trên."}
        </p>
      )}
      {active ? (
        <button
          type="button"
          onClick={finish}
          className={buttonVariants({ variant: "outline", className: "min-h-11 px-4" })}
        >
          Kết thúc phiên học bù
        </button>
      ) : (
        <button
          type="button"
          onClick={start}
          disabled={!tasks.length}
          className={buttonVariants({ className: "min-h-11 px-4" })}
        >
          Bắt đầu học bù
        </button>
      )}
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Luyện tập, nộp Mini test và ôn flashcard sau khi bắt đầu phiên được tự ghi nhận khi quay
        lại. Bạn có thể đánh dấu sau khi học xong; bài ngữ pháp cần tự đánh dấu.
      </p>
    </section>
  );
}
