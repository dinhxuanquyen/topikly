import { z } from "zod";

export const recordSchema = z
  .object({
    key: z
      .string()
      .min(1)
      .max(512)
      .regex(/^(answer|progress|exam-result|exam-draft|writing|known|review|plan):/),
    value: z.json().nullable(),
    modified: z.number().int().min(0).max(4_102_444_800_000),
    change: z.uuid(),
  })
  .strict();
export type SyncRecord = z.infer<typeof recordSchema>;
export type SyncValue = SyncRecord["value"];
export type Snapshot = Map<string, SyncValue>;
export const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
};
export function newer(a: SyncRecord, b: SyncRecord) {
  return a.modified > b.modified || (a.modified === b.modified && a.change > b.change);
}
export function mergeRecords(...sets: SyncRecord[][]): SyncRecord[] {
  const merged = new Map<string, SyncRecord>();
  for (const set of sets)
    for (const record of set) {
      const previous = merged.get(record.key);
      if (!previous || newer(record, previous)) merged.set(record.key, record);
    }
  return [...merged.values()].sort((a, b) => a.key.localeCompare(b.key));
}
/** Ghi nhận cả việc bỏ đánh dấu/xoá nháp; tombstone ngăn thiết bị cũ khôi phục dữ liệu đã xoá. */
export function captureChanges(
  snapshot: Snapshot,
  journal: SyncRecord[],
  now = Date.now(),
): SyncRecord[] {
  const records = new Map(journal.map((entry) => [entry.key, entry]));
  for (const key of new Set([...snapshot.keys(), ...records.keys()])) {
    const value = snapshot.get(key) ?? null;
    const previous = records.get(key);
    if (canonical(value) === canonical(previous?.value ?? null)) continue;
    records.set(key, {
      key,
      value,
      modified: Math.max(now, (previous?.modified ?? 0) + 1),
      change: crypto.randomUUID(),
    });
  }
  return [...records.values()];
}
