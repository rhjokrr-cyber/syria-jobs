import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const provincesTable = pgTable("provinces", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
});

export const districtsTable = pgTable("districts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  provinceId: serial("province_id").notNull().references(() => provincesTable.id),
});

export const insertProvinceSchema = createInsertSchema(provincesTable).omit({ id: true });
export type InsertProvince = z.infer<typeof insertProvinceSchema>;
export type Province = typeof provincesTable.$inferSelect;

export const insertDistrictSchema = createInsertSchema(districtsTable).omit({ id: true });
export type InsertDistrict = z.infer<typeof insertDistrictSchema>;
export type District = typeof districtsTable.$inferSelect;
