import { eq, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { categoryRules, transactions, type CategoryRule } from "@/db/schema";
import { CATEGORY_SLUGS } from "@/db/categories";

/** First matching rule wins; longer (more specific) patterns are checked first. */
export function matchRule(rules: CategoryRule[], merchant: string | null | undefined, description: string) {
  const hay = `${merchant ?? ""}\n${description}`.toLowerCase();
  return [...rules].sort((a, b) => b.pattern.length - a.pattern.length).find((r) => hay.includes(r.pattern)) ?? null;
}

export function listRules(db: DB) {
  return db.select().from(categoryRules).orderBy(categoryRules.pattern).all();
}

/**
 * Create or update a rule and apply it to existing transactions that the user hasn't
 * categorized by hand. Returns how many transactions changed.
 */
export function upsertRule(db: DB, rawPattern: string, category: string): number {
  const pattern = rawPattern.trim().toLowerCase();
  if (pattern.length < 2) throw new Error("Pattern must be at least 2 characters");
  if (!CATEGORY_SLUGS.has(category)) throw new Error(`Unknown category ${category}`);
  return db.transaction((tx) => {
    tx.insert(categoryRules).values({ pattern, category })
      .onConflictDoUpdate({ target: categoryRules.pattern, set: { category } }).run();
    const like = `%${pattern}%`;
    // Never touch hand-categorized rows; rule-set rows follow the newest matching rule.
    const res = tx.run(sql`
      UPDATE transactions SET category_override = ${category}, override_source = ${"rule:" + pattern}
      WHERE (lower(COALESCE(merchant, '')) LIKE ${like} OR lower(description) LIKE ${like})
        AND (override_source IS NULL OR override_source LIKE 'rule:%')`);
    return res.changes;
  });
}

/** Delete a rule; transactions it categorized go back to the source category. */
/** Deletes a rule and puts back the bank's category on the rows it set. Returns what was removed, for undo. */
export function deleteRule(db: DB, id: number): { pattern: string; category: string; restored: number } | null {
  return db.transaction((tx) => {
    const rule = tx.select().from(categoryRules).where(eq(categoryRules.id, id)).get();
    if (!rule) return null;
    const res = tx.run(sql`UPDATE transactions SET category_override = NULL, override_source = NULL
               WHERE override_source = ${"rule:" + rule.pattern}`);
    tx.delete(categoryRules).where(eq(categoryRules.id, id)).run();
    return { pattern: rule.pattern, category: rule.category, restored: res.changes };
  });
}

/** Manual change for one transaction ('' or null clears it). Manual beats rules. */
export function setTransactionCategory(db: DB, id: number, category: string | null) {
  if (category && !CATEGORY_SLUGS.has(category)) throw new Error(`Unknown category ${category}`);
  db.update(transactions)
    .set({ categoryOverride: category || null, overrideSource: category ? "manual" : null })
    .where(eq(transactions.id, id)).run();
}

/**
 * The Transactions page's category change. "Only this one" marks the row manual. "Every … charge"
 * creates a rule; the clicked row stays rule-owned when the rule covers it, so deleting the rule
 * really does put back the bank's category everywhere. Returns how many rows changed.
 */
export function applyCategoryChoice(db: DB, input: { id: number; category: string; merchantPattern?: string }): number {
  if (input.merchantPattern) {
    const changed = upsertRule(db, input.merchantPattern, input.category);
    const row = db.get<{ category_override: string | null }>(sql`SELECT category_override FROM transactions WHERE id = ${input.id}`);
    if (row?.category_override === input.category) return changed;
    setTransactionCategory(db, input.id, input.category);
    return changed + 1;
  }
  setTransactionCategory(db, input.id, input.category);
  return 1;
}
