"use client";

import { canonical, type Snapshot, type SyncRecord, type SyncValue } from "./model";
import { scopedName } from "./scope";
import { parsePlan } from "@/lib/planner/plan";
import { parseDraft } from "@/components/writing/writing-draft";
import { parseReviewCards } from "@/lib/lexicon/review-schedule";
import { notifyChanged } from "@/components/practice/guest-store";
import { resetKnownCache } from "@/components/lexicon/known-store";
import { invalidateReviewCache } from "@/components/lexicon/review-store";
import { invalidatePlanCache } from "@/components/planner/plan-store";

type Row = Record<string, SyncValue>;
const programs = ["topik-ii"];
const request = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("Không lưu được tiến độ."));
  });

export async function openSyncDb(base: "topikly-guest" | "topikly-exam", user: string | null) {
  if (typeof indexedDB === "undefined") throw new Error("Trình duyệt không cho phép lưu tiến độ.");
  return new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false;
    const req = indexedDB.open(scopedName(base, user), 1);
    const timer = setTimeout(() => {
      settled = true;
      reject(new Error("Kho tiến độ chưa sẵn sàng. Hãy đóng tab Topikly khác rồi thử lại."));
    }, 4000);
    req.onupgradeneeded = () => {
      const db = req.result;
      const stores = base === "topikly-guest" ? ["answers", "progress"] : ["drafts", "results"];
      for (const name of stores) {
        const auto = name === "answers" || name === "results";
        const store = db.createObjectStore(name, {
          keyPath: auto ? "id" : "key",
          autoIncrement: auto,
        });
        if (base === "topikly-guest") store.createIndex("byProgram", "program");
        else {
          store.createIndex("byGroup", "group");
          if (name === "results") store.createIndex("byExam", "examKey");
        }
      }
    };
    req.onsuccess = () => {
      clearTimeout(timer);
      if (settled) req.result.close();
      else {
        settled = true;
        resolve(req.result);
      }
    };
    req.onerror = req.onblocked = () => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(new Error("Không mở được kho tiến độ."));
      }
    };
  });
}

function withoutId(row: Row): Row {
  const copy = { ...row };
  delete copy.id;
  return copy;
}
// Chỉ là định danh dữ liệu cũ, không dùng cho bảo mật. Dữ liệu mới dùng UUID.
function legacyId(row: Row) {
  const text = canonical(row);
  return [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35]
    .map((seed) => {
      let hash = seed;
      for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
      return (hash >>> 0).toString(16).padStart(8, "0");
    })
    .join("");
}
function rowKey(store: string, row: Row): string {
  if (store === "answers") return `answer:${row.syncId ?? legacyId(withoutId(row))}`;
  if (store === "progress") return `progress:${row.key}`;
  if (store === "drafts") return `exam-draft:${row.key}`;
  return `exam-result:${row.examKey}:${row.submittedAt}`;
}
function assertStorage() {
  const probe = "topikly:sync-probe";
  localStorage.setItem(probe, "1");
  localStorage.removeItem(probe);
}
function localKey(base: string, user: string | null) {
  return scopedName(base, user);
}
function readJson(base: string, user: string | null, fallback: SyncValue): SyncValue {
  const text = localStorage.getItem(localKey(base, user));
  return text ? (JSON.parse(text) as SyncValue) : fallback;
}
function addLocal(snapshot: Snapshot, user: string | null) {
  for (const program of programs) {
    const known = readJson(`topikly:vocab-known:v1:${program}`, user, []);
    if (!Array.isArray(known)) throw new Error("Dữ liệu từ đã thuộc trên máy không hợp lệ.");
    for (const id of known)
      if (typeof id === "string") snapshot.set(`known:${program}:${id}`, { program, id });
    const cards = readJson(`topikly:vocab-review:v1:${program}`, user, []);
    for (const card of Object.values(parseReviewCards(cards)))
      snapshot.set(`review:${program}:${card.wordId}`, { program, card });
    const plan = readJson(`topikly:study-plan:v1:${program}`, user, null);
    if (plan) {
      if (!parsePlan(plan, program)) throw new Error("Lộ trình trên máy không hợp lệ.");
      snapshot.set(`plan:${program}`, plan);
    }
  }
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)!;
    let base = key;
    if (user) {
      const suffix = `:account:${user}`;
      if (!key.endsWith(suffix)) continue;
      base = key.slice(0, -suffix.length);
    } else if (key.includes(":account:")) continue;
    if (base.startsWith("topikly:writing-draft:v1:")) {
      const identity = base.slice("topikly:writing-draft:v1:".length);
      const draft = JSON.parse(localStorage.getItem(key)!);
      if (!parseDraft(draft)) throw new Error("Nháp bài Viết trên máy không hợp lệ.");
      snapshot.set(`writing:${identity}`, draft);
    }
    if (base.startsWith("topikly:exam-draft-stash:v1:")) {
      const draft = JSON.parse(localStorage.getItem(key)!) as Row;
      const identity = `exam-draft:${draft.key}`;
      const existing = snapshot.get(identity) as Row | undefined;
      if (!existing || Number(draft.updatedAt) > Number(existing.updatedAt))
        snapshot.set(identity, draft);
    }
  }
}
export async function readSnapshot(user: string | null): Promise<Snapshot> {
  assertStorage();
  const snapshot: Snapshot = new Map();
  for (const base of ["topikly-guest", "topikly-exam"] as const) {
    const db = await openSyncDb(base, user);
    try {
      for (const name of base === "topikly-guest"
        ? ["answers", "progress"]
        : ["drafts", "results"]) {
        const tx = db.transaction(name, name === "answers" ? "readwrite" : "readonly");
        const done = finished(tx);
        done.catch(() => undefined);
        const store = tx.objectStore(name);
        const rows = (await request(store.getAll())) as Row[];
        for (const row of rows) {
          // UUID được lưu một lần cho lịch sử cũ, giữ cả những lượt giống hệt nội dung/thời gian.
          if (name === "answers" && row.syncId === undefined) {
            row.syncId = crypto.randomUUID();
            store.put(row);
          }
          snapshot.set(rowKey(name, row), JSON.parse(JSON.stringify(withoutId(row))) as SyncValue);
        }
        await done;
      }
    } finally {
      db.close();
    }
  }
  addLocal(snapshot, user);
  return snapshot;
}

function writeLocal(entry: SyncRecord, user: string) {
  const [kind, program, id] = entry.key.split(":");
  const value = entry.value as Row | null;
  if (!programs.includes(program!)) throw new Error("Chương trình đồng bộ không hợp lệ.");
  if (kind === "known") {
    const base = `topikly:vocab-known:v1:${program}`;
    const ids = new Set(readJson(base, user, []) as string[]);
    if (value) ids.add(id!);
    else ids.delete(id!);
    localStorage.setItem(localKey(base, user), JSON.stringify([...ids]));
  } else if (kind === "review") {
    const base = `topikly:vocab-review:v1:${program}`;
    const cards = parseReviewCards(readJson(base, user, []));
    if (value) Object.assign(cards, parseReviewCards([value.card]));
    else delete cards[id!];
    localStorage.setItem(localKey(base, user), JSON.stringify(Object.values(cards)));
  } else {
    const base =
      kind === "plan"
        ? `topikly:study-plan:v1:${program}`
        : `topikly:writing-draft:v1:${program}:${id}`;
    if (value) localStorage.setItem(localKey(base, user), JSON.stringify(value));
    else localStorage.removeItem(localKey(base, user));
  }
}

/** So sánh lại trong giao dịch: không ghi đè thao tác người học vừa làm khi mạng đang chờ. */
export async function applyRecords(
  user: string,
  entries: SyncRecord[],
  expected: Snapshot,
): Promise<void> {
  assertStorage();
  for (const base of ["topikly-guest", "topikly-exam"] as const) {
    const db = await openSyncDb(base, user);
    try {
      for (const name of base === "topikly-guest"
        ? ["answers", "progress"]
        : ["drafts", "results"]) {
        const prefix = (
          {
            answers: "answer:",
            progress: "progress:",
            drafts: "exam-draft:",
            results: "exam-result:",
          } as Record<string, string>
        )[name]!;
        const batch = entries.filter((entry) => entry.key.startsWith(prefix));
        if (!batch.length) continue;
        const tx = db.transaction(name, "readwrite");
        const done = finished(tx);
        done.catch(() => undefined);
        const store = tx.objectStore(name);
        const rows = (await request(store.getAll())) as Row[];
        const existing = new Map(rows.map((row) => [rowKey(name, row), row]));
        for (const entry of batch) {
          const row = existing.get(entry.key);
          let actual = row ? withoutId(row) : null;
          if (name === "drafts") {
            const stash = readJson(
              `topikly:exam-draft-stash:v1:${entry.key.slice(prefix.length)}`,
              user,
              null,
            ) as Row | null;
            if (stash && (!actual || Number(stash.updatedAt) > Number(actual.updatedAt)))
              actual = stash;
          }
          if (canonical(actual ?? null) !== canonical(expected.get(entry.key) ?? null)) continue;
          if (entry.value === null) {
            if (row) store.delete((row.id ?? row.key) as IDBValidKey);
          } else {
            const value = entry.value as Row;
            const auto = name === "answers" || name === "results";
            store.put(auto && row ? { ...value, id: row.id } : value);
          }
          if (name === "drafts")
            localStorage.removeItem(
              localKey(`topikly:exam-draft-stash:v1:${entry.key.slice(prefix.length)}`, user),
            );
        }
        if (name === "results") {
          const all = (await request(store.getAll())) as Row[];
          const counts = new Map<string, number>();
          for (const row of all.sort((a, b) => Number(b.submittedAt) - Number(a.submittedAt))) {
            const key = String(row.examKey);
            const count = (counts.get(key) ?? 0) + 1;
            counts.set(key, count);
            if (count > 10) store.delete(row.id as IDBValidKey);
          }
        }
        await done;
      }
    } finally {
      db.close();
    }
  }
  // localStorage đồng bộ: đọc lại ngay trước khi ghi để tránh ghi đè thay đổi trong tab khác.
  const fresh = new Map<string, SyncValue>();
  addLocal(fresh, user);
  for (const entry of entries) {
    if (!/^(known|review|plan|writing):/.test(entry.key)) continue;
    if (canonical(fresh.get(entry.key) ?? null) !== canonical(expected.get(entry.key) ?? null))
      continue;
    writeLocal(entry, user);
  }
  resetKnownCache();
  invalidateReviewCache();
  invalidatePlanCache();
  window.dispatchEvent(new StorageEvent("storage", { key: null }));
  window.dispatchEvent(new Event("topikly:exam-changed"));
  notifyChanged();
}
