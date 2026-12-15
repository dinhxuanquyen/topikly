import {
  DAILY_MINUTES,
  generateDays,
  isDateKey,
  type PlannerCatalog,
  type PlanTask,
  type StudyPlan,
} from "./plan";

export interface CatchUpTask extends PlanTask {
  scheduledDate: string;
}
const resourceKey = (task: PlanTask) => `${task.kind}:${task.id}`;

/** Giữ mã nhiệm vụ/ngày gốc để học bù không tạo tiến độ hoặc lịch sử giả. */
export function overdueTasks(
  plan: StudyPlan,
  catalog: PlannerCatalog,
  today: string,
): CatchUpTask[] {
  if (!isDateKey(today)) return [];
  return generateDays(plan, catalog)
    .filter((day) => day.date < today)
    .flatMap((day) => day.tasks.map((task) => ({ ...task, scheduledDate: day.date })));
}

function todayResources(plan: StudyPlan, catalog: PlannerCatalog, today: string) {
  return new Set(
    generateDays(plan, catalog)
      .find((day) => day.date === today)
      ?.tasks.map(resourceKey),
  );
}

/** Chọn bài cũ nhất vừa quỹ học thêm; giữ trọn Mini test và mỗi tài nguyên chỉ một lần. */
export function suggestCatchUp(
  plan: StudyPlan,
  catalog: PlannerCatalog,
  today: string,
  minutes: number,
): CatchUpTask[] {
  if (!DAILY_MINUTES.some((value) => value === minutes)) return [];
  const used = todayResources(plan, catalog, today);
  const tasks: CatchUpTask[] = [];
  let remaining = minutes;
  for (const task of overdueTasks(plan, catalog, today)) {
    const key = resourceKey(task);
    if (plan.completed[task.taskId] || used.has(key) || task.minutes > remaining) continue;
    tasks.push(task);
    used.add(key);
    remaining -= task.minutes;
    if (!remaining || tasks.length === 20) break;
  }
  return tasks;
}

/** Kiểm tra lại tham chiếu trên máy/đám mây; không cho một hoạt động hoàn thành nhiều ngày lặp. */
export function activeCatchUp(
  plan: StudyPlan,
  catalog: PlannerCatalog,
  today: string,
): CatchUpTask[] {
  const session = plan.catchUp;
  if (!session || session.day !== today) return [];
  const byId = new Map(overdueTasks(plan, catalog, today).map((task) => [task.taskId, task]));
  const used = todayResources(plan, catalog, today);
  const tasks: CatchUpTask[] = [];
  let remaining = session.minutes;
  for (const id of session.taskIds) {
    const task = byId.get(id);
    if (!task || used.has(resourceKey(task)) || task.minutes > remaining) continue;
    tasks.push(task);
    used.add(resourceKey(task));
    remaining -= task.minutes;
  }
  return tasks;
}
