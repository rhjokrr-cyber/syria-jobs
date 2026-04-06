import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import fs from "fs";
import path from "path";
import * as schema from "./schema";

const { Pool } = pg;

const databasePath =
  process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "jobs.sqlite");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const connectionString =
  process.env.DATABASE_URL ?? `postgresql://localhost/${databasePath}`;

export const pool = new Pool({ connectionString });
export const db = drizzle(pool, { schema });

export * from "./schema";
