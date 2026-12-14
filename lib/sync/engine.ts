"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { applyRecords, readSnapshot } from "./local";
import { canonical, captureChanges, mergeRecords, type SyncRecord } from "./model";
import { getLearningOwner, scopedName } from "./scope";
import { validateRecord } from "./validate";
import { getSyncClient } from "@/lib/auth/client";

const journalKey = (user: string) => scopedName("topikly:sync-journal:v1", user);
function readJournal(user: string): SyncRecord[] {
  const raw = JSON.parse(localStorage.getItem(journalKey(user)) ?? "[]") as unknown;
  if (!Array.isArray(raw)) throw new Error("Nhật ký đồng bộ không hợp lệ.");
  return raw.map(validateRecord);
}
function writeJournal(user: string, records: SyncRecord[]) {
  localStorage.setItem(journalKey(user), JSON.stringify(records));
}
async function assertOwner(client: SupabaseClient, user: string) {
  const { data, error } = await client.auth.getSession();
  if (error || data.session?.user.id !== user || getLearningOwner() !== user)
    throw new Error("Phiên đăng nhập đã thay đổi. Hãy tải lại trang.");
  return data.session.access_token;
}
async function download(client: SupabaseClient): Promise<SyncRecord[]> {
  const records: SyncRecord[] = [];
  let cursor = "";
  for (;;) {
    // RLS giới hạn người sở hữu. Phân trang theo khoá, không giới hạn ngầm ở 1.000 bản ghi.
    let query = client
      .from("learning_records")
      .select("key,value,modified,change")
      .order("key")
      .limit(500);
    if (cursor) query = query.gt("key", cursor);
    const { data, error } = await query;
    if (error) throw new Error("Không tải được tiến độ. Kiểm tra kết nối và cấu hình Supabase.");
    records.push(...(data ?? []).map(validateRecord));
    if (!data?.length) break;
    cursor = data[data.length - 1]!.key;
  }
  return records;
}
async function upload(client: SupabaseClient, records: SyncRecord[]) {
  let batch: SyncRecord[] = [];
  let bytes = 2;
  const flush = async () => {
    if (!batch.length) return;
    const { error } = await client.rpc("merge_learning_records", { records: batch });
    if (error) throw new Error("Chưa đồng bộ được. Dữ liệu trên máy vẫn được giữ để thử lại.");
    batch = [];
    bytes = 2;
  };
  for (const entry of records) {
    const size = new TextEncoder().encode(JSON.stringify(entry)).length + 1;
    if (batch.length >= 100 || bytes + size > 1_000_000) await flush();
    batch.push(entry);
    bytes += size;
  }
  await flush();
}

let running: Promise<void> | null = null;
export function syncLearning(
  client: SupabaseClient,
  user: string,
  importGuest = false,
): Promise<void> {
  if (running) return running;
  const work = async () => {
    const token = await assertOwner(client, user);
    const transport = getSyncClient(token);
    const snapshot = await readSnapshot(user);
    const local = captureChanges(snapshot, readJournal(user));
    local.forEach(validateRecord);
    writeJournal(user, local); // outbox bền vững trước khi gọi mạng
    const remote = await download(transport);
    await assertOwner(client, user);
    const current = await readSnapshot(user);
    const changes = captureChanges(current, local);
    const merged = mergeRecords(remote, changes);
    const remoteMap = new Map(remote.map((entry) => [entry.key, entry]));
    await upload(
      transport,
      merged.filter((entry) => canonical(entry) !== canonical(remoteMap.get(entry.key))),
    );
    await assertOwner(client, user);
    await applyRecords(user, merged, current);
    writeJournal(user, merged);
    if (importGuest) {
      await assertOwner(client, user);
      const guest = await readSnapshot(null);
      const account = await readSnapshot(user);
      // Chỉ lấp mục chưa có trên tài khoản (kể cả tombstone); nhập lặp không nhân lịch sử.
      const existing = new Set(merged.map((entry) => entry.key));
      const missing = new Map(
        [...guest].filter(([key]) => !existing.has(key) && !account.has(key)),
      );
      const imports = captureChanges(missing, []);
      imports.forEach(validateRecord);
      await applyRecords(user, imports, account);
      writeJournal(user, mergeRecords(merged, imports));
      await upload(transport, imports);
    }
  };
  const locked = async () => {
    if (navigator.locks)
      await navigator.locks.request(`topikly-sync:${user}`, async () => {
        await work();
      });
    else await work();
  };
  const pending = locked().finally(() => {
    running = null;
  });
  running = pending;
  return pending;
}
