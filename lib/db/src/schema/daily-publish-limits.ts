import {
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const dailyPublishLimitsTable = pgTable(
  "daily_publish_limits",
  {
    id: serial("id").primaryKey(),
    identityHash: text("identity_hash").notNull(),
    utcDay: date("utc_day").notNull(),
    publishCount: integer("publish_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("daily_publish_limits_identity_day_unique").on(
      table.identityHash,
      table.utcDay,
    ),
    index("daily_publish_limits_utc_day_idx").on(table.utcDay),
  ],
);

export type DailyPublishLimit = typeof dailyPublishLimitsTable.$inferSelect;
