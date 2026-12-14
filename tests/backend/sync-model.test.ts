import { describe, expect, it } from "vitest";
import { captureChanges, canonical, mergeRecords, type SyncRecord } from "@/lib/sync/model";
import { validateRecord } from "@/lib/sync/validate";

const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const record = (
  key: string,
  modified = 1,
  value: SyncRecord["value"] = { program: "topik-ii", id: "word-1" },
): SyncRecord => ({ key, value, modified, change: a });
describe("đồng bộ từng bản ghi", () => {
  it("gộp hai thiết bị không mất các lượt học độc lập; retry không nhân bản", () => {
    const left = record("answer:left");
    const right = record("answer:right");
    expect(mergeRecords([left], [right], [left])).toHaveLength(2);
  });
  it("tombstone mới thắng dữ liệu cũ; thứ tự gửi và retry không đổi kết quả", () => {
    const old = record("known:topik-ii:word-1", 10);
    const removed = record(old.key, 20, null);
    expect(mergeRecords([removed], [old])).toEqual([removed]);
    expect(mergeRecords([old], [removed])).toEqual([removed]);
    expect(captureChanges(new Map(), [removed])).toEqual([removed]);
  });
  it("xung đột cùng mốc thời gian có thứ tự ổn định", () => {
    const left = record("known:topik-ii:word-1");
    const right = { ...left, value: null, change: b };
    expect(mergeRecords([left], [right])).toEqual(mergeRecords([right], [left]));
    expect(mergeRecords([left], [right])).toEqual([right]);
  });
  it("chỉ phát sinh thay đổi thực; bỏ đã thuộc tạo tombstone", () => {
    const previous = record("known:topik-ii:word-1");
    expect(captureChanges(new Map([[previous.key, previous.value]]), [previous], 50)).toEqual([
      previous,
    ]);
    const change = captureChanges(new Map(), [previous], 50)[0]!;
    expect(change.value).toBeNull();
    expect(change.modified).toBe(50);
  });
  it("chuẩn hoá thứ tự thuộc tính để không đẩy lại dữ liệu không đổi", () => {
    expect(canonical({ b: 2, a: [1, 3] })).toBe(canonical({ a: [1, 3], b: 2 }));
  });
  it("không cho khoá trỏ sang mục khác hoặc dữ liệu lỗi vào kho học", () => {
    expect(() => validateRecord(record("known:topik-ii:word-1"))).not.toThrow();
    expect(() => validateRecord(record("known:topik-ii:word-2"))).toThrow();
    expect(() => validateRecord(record("writing:topik-ii:__proto__"))).toThrow();
    expect(() => validateRecord(record("progress:topik-ii:r01", 1, {}))).toThrow();
    expect(() =>
      validateRecord({ ...record("known:topik-ii:word-1"), modified: Infinity }),
    ).toThrow();
  });
});
