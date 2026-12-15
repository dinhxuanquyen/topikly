"use client";

import Link from "next/link";
import type { PlanTask, ResourceKind, StudyPlan } from "@/lib/planner/plan";

const labels: Record<ResourceKind, string> = {
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  practice: "Luyện tập",
  mini_test: "Mini test",
};
export function PlanTaskList({
  program,
  tasks,
  completed,
  disabled = false,
  preview = false,
  catchUp = false,
  onToggle,
}: {
  program: string;
  tasks: (PlanTask & { scheduledDate?: string })[];
  completed: StudyPlan["completed"];
  disabled?: boolean;
  preview?: boolean;
  catchUp?: boolean;
  onToggle: (id: string, checked: boolean) => void;
}) {
  return (
    <ul className="mt-4 divide-y divide-border">
      {tasks.map((task) => (
        <li key={task.taskId} className="flex items-start gap-3 py-4">
          {!preview && (
            <label className="flex min-h-11 min-w-11 items-center justify-center rounded-lg focus-within:ring-3 focus-within:ring-ring/50">
              <input
                type="checkbox"
                aria-label={`Hoàn thành: ${task.title}`}
                checked={Boolean(completed[task.taskId])}
                disabled={disabled}
                onChange={(event) => onToggle(task.taskId, event.target.checked)}
                className="size-5 accent-primary"
              />
            </label>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">
              {labels[task.kind]} · {task.minutes} phút
              {task.priority ? " · Ưu tiên từ test trình độ" : ""}
              {task.scheduledDate
                ? ` · Bài ngày ${task.scheduledDate.split("-").reverse().join("/")}`
                : ""}
            </p>
            {!preview && task.kind === "practice" && task.questionIds?.length ? (
              <p className="text-sm text-muted-foreground">
                Tự hoàn thành khi trả lời {Math.min(5, task.questionIds.length)} câu khác nhau{" "}
                {catchUp ? "sau khi bắt đầu phiên" : "trong hôm nay"}.
              </p>
            ) : null}
            {preview ? (
              <p className="py-2 text-base font-semibold">{task.title}</p>
            ) : (
              <Link
                href={task.href}
                className="inline-block min-h-11 py-2 text-base font-semibold underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-ring"
              >
                {task.title}
              </Link>
            )}
            {!preview && task.kind === "vocab" && (
              <Link
                href={`/${program}/ly-thuyet/tu-vung/on-tap?tu=${encodeURIComponent(task.id)}`}
                aria-label={`Ôn flashcard: ${task.title}`}
                className="flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline underline-offset-4"
              >
                Ôn flashcard
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
