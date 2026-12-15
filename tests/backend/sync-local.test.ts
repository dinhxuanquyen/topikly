// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mergeRecords, type SyncRecord } from "@/lib/sync/model";
import { applyRecords, openSyncDb, readSnapshot } from "@/lib/sync/local";
import { getLearningOwner, setLearningOwner, scopedName } from "@/lib/sync/scope";
import { loadAnswers, recordAnswer, setMarked } from "@/components/practice/guest-store";
import { getKnownSnapshot, resetKnownCache, setWordKnown } from "@/components/lexicon/known-store";
import { syncLearning } from "@/lib/sync/engine";
import {
  saveResult,
  saveDraft as saveExamDraft,
  loadLatestAttempt,
} from "@/components/exam/exam-store";
import { submitExam } from "@/lib/exam/submit";
import {
  saveDraft as saveWritingDraft,
  loadDraft as loadWritingDraft,
} from "@/components/writing/writing-draft";
import { rateWord, readReviewCards } from "@/components/lexicon/review-store";
import { writePlan, readPlan } from "@/components/planner/plan-store";

const { transport } = vi.hoisted(() => ({ transport: vi.fn() }));
vi.mock("@/lib/auth/client", () => ({ getSyncClient: transport }));
let user: string;
let remote: SyncRecord[];
let offline: boolean;
let onUpload: (() => Promise<void>) | null;
let onDownload: (() => void) | null;
let client: SupabaseClient;
const answer = {
  program: "topik-ii",
  questionId: "r10-0001",
  type_code: "R10",
  skill: "reading" as const,
  selectedLabel: "①",
  correct: false,
  timeSpentMs: 500,
  answeredAt: 100,
};
const meta = {
  program: answer.program,
  questionId: answer.questionId,
  type_code: answer.type_code,
  skill: answer.skill,
};
const record = (key: string, value: SyncRecord["value"], modified = Date.now()): SyncRecord => ({
  key,
  value,
  modified,
  change: crypto.randomUUID(),
});
async function clearDb(owner: string | null) {
  for (const base of ["topikly-guest", "topikly-exam"] as const) {
    const db = await openSyncDb(base, owner);
    const tx = db.transaction([...db.objectStoreNames], "readwrite");
    for (const name of db.objectStoreNames) tx.objectStore(name).clear();
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }
}
beforeEach(async () => {
  user = crypto.randomUUID();
  remote = [];
  offline = false;
  onUpload = null;
  onDownload = null;
  setLearningOwner(user);
  localStorage.clear();
  resetKnownCache();
  await clearDb(null);
  const fake = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: getLearningOwner() }, access_token: "pinned-token" } },
        error: null,
      }),
    },
    from: () => {
      let cursor = "";
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        gt: (_key: string, value: string) => {
          cursor = value;
          return query;
        },
        then: (resolve: (value: unknown) => void) => {
          onDownload?.();
          resolve({
            data: offline
              ? null
              : remote
                  .filter((entry) => entry.key > cursor)
                  .sort((a, b) => a.key.localeCompare(b.key))
                  .slice(0, 500),
            error: offline ? { message: "offline" } : null,
          });
        },
      };
      return query;
    },
    rpc: async (_name: string, args: { records: SyncRecord[] }) => {
      if (offline) return { error: { message: "offline" } };
      if (onUpload) {
        const action = onUpload;
        onUpload = null;
        await action();
      }
      remote = mergeRecords(remote, args.records);
      return { error: null };
    },
  };
  client = fake as unknown as SupabaseClient;
  transport.mockReturnValue(client);
});
afterEach(() => {
  setLearningOwner(null);
});
describe("đồng bộ với kho IndexedDB thực tế", () => {
  it("làm mới cache ngay cả khi không có màn học nào đang lắng nghe storage", async () => {
    expect(getKnownSnapshot("topik-ii").known.size).toBe(0);
    expect(Object.keys(readReviewCards("topik-ii").cards)).toHaveLength(0);
    expect(readPlan("topik-ii").plan).toBeNull();
    remote = [
      record("known:topik-ii:word-1", { program: "topik-ii", id: "word-1" }),
      record("review:topik-ii:word-1", {
        program: "topik-ii",
        card: {
          wordId: "word-1",
          rating: "good",
          reviews: 1,
          intervalDays: 3,
          dueAt: 1000,
          lastReviewedAt: 100,
        },
      }),
      record("plan:topik-ii", {
        version: 1,
        program: "topik-ii",
        startDate: "2026-12-14",
        examDate: "2027-01-14",
        targetLevel: 4,
        minutesPerDay: 30,
        weakTypeCodes: [],
        completed: {},
      }),
    ];
    await syncLearning(client, user);
    expect(getKnownSnapshot("topik-ii").known.has("word-1")).toBe(true);
    expect(readReviewCards("topik-ii").cards["word-1"]?.rating).toBe("good");
    expect(readPlan("topik-ii").plan?.targetLevel).toBe(4);
  });
  it("giữ đủ các lượt cũ trùng nội dung, gán định danh một lần và nhập không nhân bản", async () => {
    const db = await openSyncDb("topikly-guest", null);
    const tx = db.transaction("answers", "readwrite");
    tx.objectStore("answers").add(answer);
    tx.objectStore("answers").add(answer);
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
    await syncLearning(client, user, true);
    await syncLearning(client, user, true);
    expect(await loadAnswers("topik-ii")).toHaveLength(2);
    expect(remote.filter((entry) => entry.key.startsWith("answer:"))).toHaveLength(2);
  });
  it("khôi phục đề Viết, điểm tự chấm, nháp, flashcard và lộ trình trên máy mới", async () => {
    const outcome = submitExam({
      program: "topik-ii",
      kind: "mini",
      examId: "viet-01",
      answers: {},
    });
    if (!outcome.ok) throw new Error("Không dựng được đề Viết thử nghiệm");
    await saveResult(outcome.result, { "w53-0002": 20 });
    await saveExamDraft({
      key: "topik-ii:mini:viet-01",
      group: "topik-ii:mini",
      program: "topik-ii",
      kind: "mini",
      examId: "viet-01",
      startedAt: 100,
      updatedAt: 200,
      answers: {},
      marked: [],
      blockIndex: 0,
      writing: { "w53-0002": { text: "내용" } },
    });
    await saveWritingDraft("topik-ii", "w54-0002", {
      essay: "새로운 내용",
      blanks: {},
      checked: [],
      selfScore: 30,
    });
    rateWord("topik-ii", "word-1", "good");
    writePlan("topik-ii", {
      version: 1,
      program: "topik-ii",
      startDate: "2026-12-14",
      examDate: "2027-01-14",
      targetLevel: 4,
      minutesPerDay: 30,
      catchUp: { day: "2026-12-15", startedAt: 100, minutes: 15, taskIds: ["2026-12-14:vocab:v1"] },
      weakTypeCodes: [],
      completed: {},
    });
    await syncLearning(client, user);
    expect(remote.some((entry) => entry.key.startsWith("exam-result:"))).toBe(true);
    await clearDb(user);
    localStorage.clear();
    await syncLearning(client, user);
    expect((await loadLatestAttempt("topik-ii", "mini", "viet-01"))?.selfPoints).toEqual({
      "w53-0002": 20,
    });
    expect((await loadWritingDraft("topik-ii", "w54-0002"))?.essay).toBe("새로운 내용");
    expect(readReviewCards("topik-ii").cards["word-1"]?.rating).toBe("good");
    expect(readPlan("topik-ii").plan?.targetLevel).toBe(4);
    expect(readPlan("topik-ii").plan?.catchUp?.taskIds).toEqual(["2026-12-14:vocab:v1"]);
  });
  it("không nhập khách tự động; nhập theo yêu cầu, retry không nhân lịch sử", async () => {
    setLearningOwner(null);
    await recordAnswer(answer);
    setLearningOwner(user);
    await syncLearning(client, user);
    expect(await loadAnswers("topik-ii")).toHaveLength(0);
    await syncLearning(client, user, true);
    await syncLearning(client, user, true);
    expect(await loadAnswers("topik-ii")).toHaveLength(1);
    expect(remote.filter((entry) => entry.key.startsWith("answer:"))).toHaveLength(1);
    setLearningOwner(null);
    expect(await loadAnswers("topik-ii")).toHaveLength(1);
  });
  it("phục hồi máy mới, giữ cả hai lượt học độc lập", async () => {
    await recordAnswer(answer);
    await syncLearning(client, user);
    const previous = remote.find((entry) => entry.key.startsWith("answer:"))!;
    const id = crypto.randomUUID();
    remote.push(
      record(`answer:${id}`, { ...(previous.value as object), syncId: id, answeredAt: 200 }),
    );
    await syncLearning(client, user);
    expect(await loadAnswers("topik-ii")).toHaveLength(2);
    await clearDb(user);
    localStorage.clear(); // mô phỏng thiết bị mới, không có journal cũ
    await syncLearning(client, user);
    expect(await loadAnswers("topik-ii")).toHaveLength(2);
  });
  it("offline giữ thay đổi, kết nối lại gửi tombstone không khôi phục từ đã bỏ", async () => {
    setWordKnown("topik-ii", "word-1", true);
    await syncLearning(client, user);
    offline = true;
    setWordKnown("topik-ii", "word-1", false);
    await expect(syncLearning(client, user)).rejects.toThrow();
    offline = false;
    await syncLearning(client, user);
    expect(getKnownSnapshot("topik-ii").known.has("word-1")).toBe(false);
    expect(remote.find((entry) => entry.key === "known:topik-ii:word-1")?.value).toBeNull();
  });
  it("không ghi đè thao tác đánh dấu mới trong lúc đang tải lên", async () => {
    await recordAnswer(answer);
    onUpload = () => setMarked(meta, true).then(() => undefined);
    await syncLearning(client, user);
    const current = await readSnapshot(user);
    expect(
      (current.get(`progress:topik-ii:${answer.questionId}`) as { marked: boolean }).marked,
    ).toBe(true);
    await syncLearning(client, user);
    expect(
      (remote.find((entry) => entry.key.startsWith("progress:"))!.value as { marked: boolean })
        .marked,
    ).toBe(true);
  });
  it("không áp dụng kết quả khi phiên đổi giữa chừng; tài khoản và khách có kho riêng", async () => {
    await recordAnswer(answer);
    const other = crypto.randomUUID();
    onDownload = () => setLearningOwner(other);
    await expect(syncLearning(client, user)).rejects.toThrow(/Phiên/);
    expect(await loadAnswers("topik-ii")).toHaveLength(0);
    expect(scopedName("topikly-guest")).not.toBe(scopedName("topikly-guest", user));
    setLearningOwner(null);
    expect(await loadAnswers("topik-ii")).toHaveLength(0);
  });
  it("apply không đè trạng thái mới hơn so với ảnh chụp trước request", async () => {
    const before = await readSnapshot(user);
    setWordKnown("topik-ii", "word-1", true);
    await applyRecords(user, [record("known:topik-ii:word-1", null)], before);
    expect(getKnownSnapshot("topik-ii").known.has("word-1")).toBe(true);
  });
});
