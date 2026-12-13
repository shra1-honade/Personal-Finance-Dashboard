import { eq, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { settings } from "@/db/schema";

/** Owner's goal: save this share of take-home pay from every paycheck (see context/user-profile.md). */
export const DEFAULT_SAVINGS_TARGET = 0.7;

export function getSavingsTarget(db: DB): number {
  const row = db.select().from(settings).where(eq(settings.key, "savings_target")).get();
  const v = Number(row?.value);
  return Number.isFinite(v) && v >= 0 && v < 1 ? v : DEFAULT_SAVINGS_TARGET;
}

export function setSavingsTarget(db: DB, target: number) {
  if (!(target >= 0 && target < 1)) throw new Error("Savings target must be between 0% and 99%");
  db.insert(settings).values({ key: "savings_target", value: target })
    .onConflictDoUpdate({ target: settings.key, set: { value: target, updatedAt: sql`(datetime('now'))` } }).run();
}
