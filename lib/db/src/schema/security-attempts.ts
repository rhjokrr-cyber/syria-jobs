import {
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const securityAttemptsTable = pgTable(
  "security_attempts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    scope: text("scope").notNull(),
    keyHash: text("key_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    windowStartedAt: timestamp("window_started_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
    blockedUntil: timestamp("blocked_until", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("security_attempts_scope_key_hash_unique").on(
      table.scope,
      table.keyHash,
    ),
  ],
);
