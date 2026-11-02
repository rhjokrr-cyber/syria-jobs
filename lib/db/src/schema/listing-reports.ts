import {
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const listingReportsTable = pgTable(
  "listing_reports",
  {
    id: serial("id").primaryKey(),
    listingType: text("listing_type").notNull(),
    listingId: integer("listing_id").notNull(),
    reason: text("reason").notNull(),
    reporterHash: text("reporter_hash").notNull(),
    status: text("status").notNull().default("pending"),
    decision: text("decision"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("listing_reports_device_listing_unique").on(
      table.listingType,
      table.listingId,
      table.reporterHash,
    ),
    index("listing_reports_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
    index("listing_reports_target_status_idx").on(
      table.listingType,
      table.listingId,
      table.status,
    ),
  ],
);

export type ListingReport = typeof listingReportsTable.$inferSelect;
export type InsertListingReport = typeof listingReportsTable.$inferInsert;
