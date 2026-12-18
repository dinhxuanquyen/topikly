"use client";

import { scopedName, learningChanged } from "@/lib/sync/scope";

import { useSyncExternalStore } from "react";
import { parsePlan, type StudyPlan } from "@/lib/planner/plan";

const PREFIX = "topikly:study-plan:v1:";
interface Snapshot {
  plan: StudyPlan | null;
  persisted: boolean;
  ready: boolean;
}
const EMPTY: Snapshot = { plan: null, persisted: true, ready: false };
const snapshots = new Map<string, Snapshot>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
export function invalidatePlanCache() {
  snapshots.clear();
  notify();
}

export function readPlan(program: string): Snapshot {
  const cached = snapshots.get(scopedName(program));
  if (cached) return cached;
  let plan: StudyPlan | null = null;
  try {
    const raw = localStorage.getItem(scopedName(PREFIX + program));
    if (raw) plan = parsePlan(JSON.parse(raw), program);
  } catch {
    /* Trình duyệt chặn lưu trữ hoặc dữ liệu hỏng: vẫn cho lập kế hoạch. */
  }
  const snapshot = { plan, persisted: true, ready: true };
  snapshots.set(scopedName(program), snapshot);
  return snapshot;
}

/** Đọc đĩa trước khi sửa cấu hình, kể cả khi sự kiện storage từ tab khác chưa tới. */
export function readPlanForUpdate(program: string): Snapshot {
  const current = readPlan(program);
  // Bản trong bộ nhớ là bản mới nhất khi lần ghi trước bị chặn.
  if (!current.persisted) return current;
  let raw: string | null;
  try {
    raw = localStorage.getItem(scopedName(PREFIX + program));
  } catch {
    throw new Error(
      "Chưa đọc được lộ trình mới nhất trên thiết bị. Hãy cho phép lưu trữ rồi thử lại.",
    );
  }
  let plan: StudyPlan | null = null;
  try {
    plan = raw ? parsePlan(JSON.parse(raw), program) : null;
  } catch {
    /* Dữ liệu đĩa hỏng: chặn ghi đè bằng bản cache cũ. */
  }
  if (JSON.stringify(plan) === JSON.stringify(current.plan)) return current;
  const snapshot = { plan, persisted: true, ready: true };
  snapshots.set(scopedName(program), snapshot);
  notify();
  return snapshot;
}

/** Chỉ cập nhật sau thao tác người học; ghi đồng bộ để tải lại ngay không mất thay đổi. */
export function writePlan(program: string, plan: StudyPlan): boolean {
  if (!parsePlan(plan, program)) return false;
  let persisted = true;
  try {
    localStorage.setItem(scopedName(PREFIX + program), JSON.stringify(plan));
  } catch {
    persisted = false;
  }
  snapshots.set(scopedName(program), { plan, persisted, ready: true });
  notify();
  learningChanged();
  return persisted;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(PREFIX)) {
      snapshots.clear();
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useStudyPlan(program: string): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => readPlan(program),
    () => EMPTY,
  );
}
