import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { districtsTable } from "./provinces";

export const jobSeekersTable = pgTable("job_seekers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  profession: text("profession").notNull(),
  districtId: integer("district_id")
    .notNull()
    .references(() => districtsTable.id),
  experienceYears: integer("experience_years").notNull(),
  skills: text("skills").array().notNull(),
  bio: text("bio").notNull(),
  desiredJobType: text("desired_job_type"),
  contactMethod: text("contact_method").notNull(),
  contact: text("contact").notNull(),
  pinHash: text("pin_hash").notNull(),
  isHidden: boolean("is_hidden").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type JobSeeker = typeof jobSeekersTable.$inferSelect;
export type InsertJobSeeker = typeof jobSeekersTable.$inferInsert;
