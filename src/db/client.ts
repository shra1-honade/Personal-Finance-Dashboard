import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { CATEGORY_SEED } from "./categories";

export type DB = BetterSQLite3Database<typeof schema>;

/** Open a DB, apply migrations and seed categories. Use ":memory:" in tests. */
export function openDb(file: string): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  db.insert(schema.categories).values([...CATEGORY_SEED]).onConflictDoNothing().run();
  return db;
}

export const dbPath = () => process.env.DATABASE_PATH ?? "./data/finance.db";

const globalForDb = globalThis as unknown as { __db?: DB };

/** Process-wide singleton (survives Next.js dev hot reloads). */
export function getDb(): DB {
  globalForDb.__db ??= openDb(dbPath());
  return globalForDb.__db;
}
