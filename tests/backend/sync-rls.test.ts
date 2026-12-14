import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const change = "00000000-0000-4000-8000-000000000001";
let db: PGlite;
async function asUser(id: string) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id]);
  await db.exec("SET ROLE authenticated");
}
async function merge(modified: number, value: unknown = { program: "topik-ii", id: "word-1" }) {
  await db.query("SELECT public.merge_learning_records($1::jsonb)", [
    JSON.stringify([{ key: "known:topik-ii:word-1", value, modified, change }]),
  ]);
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${A}'), ('${B}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;`);
  await db.exec(readFileSync("supabase/migrations/0003_learning_sync.sql", "utf8"));
}, 30_000);
afterAll(async () => {
  await db?.close();
});
describe("RLS và merge chạy trên PostgreSQL", () => {
  it("retry idempotent; gói cũ đến sau không ghi đè gói mới", async () => {
    await asUser(A);
    await merge(20);
    await merge(20);
    await merge(10, null);
    const rows = await db.query<{ modified: number; value: unknown }>(
      "SELECT modified, value FROM public.learning_records",
    );
    expect(rows.rows).toHaveLength(1);
    expect(Number(rows.rows[0]!.modified)).toBe(20);
    expect(rows.rows[0]!.value).not.toBeNull();
  });
  it("B không thấy, sửa hoặc tạo bản ghi dưới id của A", async () => {
    await asUser(B);
    expect((await db.query("SELECT * FROM public.learning_records")).rows).toEqual([]);
    await db.query("UPDATE public.learning_records SET modified = 99 WHERE user_id = $1", [A]);
    await expect(
      db.query(
        "INSERT INTO public.learning_records(user_id,key,value,modified,change) VALUES ($1,'known:topik-ii:word-2',null,99,$2)",
        [A, change],
      ),
    ).rejects.toThrow(/row-level security/i);
    await merge(30, null);
    await asUser(A);
    expect(
      Number(
        (await db.query<{ modified: number }>("SELECT modified FROM public.learning_records"))
          .rows[0]!.modified,
      ),
    ).toBe(20);
  });
  it("xoá được đồng bộ thành tombstone và dữ liệu cũ không khôi phục nó", async () => {
    await asUser(A);
    await merge(40, null);
    await merge(30);
    expect(
      (await db.query<{ value: unknown }>("SELECT value FROM public.learning_records")).rows[0]!
        .value,
    ).toBeNull();
  });
  it("khách không đọc hoặc gọi hàm ghi; batch quá lớn bị chặn", async () => {
    await db.exec("RESET ROLE; SET ROLE anon");
    await expect(db.query("SELECT * FROM public.learning_records")).rejects.toThrow(
      /permission denied/i,
    );
    await expect(merge(50)).rejects.toThrow(/permission denied/i);
    await asUser(A);
    await expect(
      db.query("SELECT public.merge_learning_records($1::jsonb)", [
        JSON.stringify(Array.from({ length: 101 }, () => ({}))),
      ]),
    ).rejects.toThrow(/invalid sync batch/i);
  });
  it("xoá tài khoản xoá luôn dữ liệu cá nhân", async () => {
    await db.exec("RESET ROLE");
    await db.query("DELETE FROM auth.users WHERE id = $1", [B]);
    expect(
      (await db.query("SELECT * FROM public.learning_records WHERE user_id = $1", [B])).rows,
    ).toHaveLength(0);
  });
});
