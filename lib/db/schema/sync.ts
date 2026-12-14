import { bigint, jsonb, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { userId } from "./_shared";
import type { SyncValue } from "@/lib/sync/model";

// Bản sao tiến độ cá nhân, không dùng làm điểm thi được chứng thực hoặc quyền Premium.
export const learningRecords = pgTable(
  "learning_records",
  {
    userId: userId(),
    key: text("key").notNull(),
    value: jsonb("value").$type<SyncValue>(),
    modified: bigint("modified", { mode: "number" }).notNull(),
    change: uuid("change").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.key] })],
);
