import { sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db/client";
import { EFFECTIVE_DETAILED } from "@/db/sql";

export type SpendingGroup = "category" | "category_detailed" | "merchant" | "account";

const GROUP_EXPR: Record<SpendingGroup, SQL> = {
  category: sql`c.name`,
  category_detailed: EFFECTIVE_DETAILED,
  merchant: sql`COALESCE(t.merchant, t.description)`,
  account: sql`a.name`,
};

/** Expenses (positive cents) between two dates (inclusive), grouped at any level. Transfers excluded. */
export function spendingBy(
  db: DB, opts: { from: string; to: string; groupBy: SpendingGroup; category?: string; limit?: number },
) {
  const key = GROUP_EXPR[opts.groupBy];
  const filter = opts.category
    ? sql`AND (c.slug = ${opts.category} OR c.name = ${opts.category} OR ${EFFECTIVE_DETAILED} = ${opts.category})`
    : sql``;
  return db.all<{ label: string; cents: number; count: number }>(sql`
    SELECT ${key} AS label, -SUM(t.amount_cents) AS cents, COUNT(*) AS count
    FROM transactions t
    JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    JOIN accounts a ON a.id = t.account_id
    WHERE c.kind = 'expense' AND t.date >= ${opts.from} AND t.date <= ${opts.to} ${filter}
    GROUP BY label HAVING cents > 0 ORDER BY cents DESC LIMIT ${opts.limit ?? 50}`);
}

/** "FOOD_AND_DRINK_COFFEE" under "FOOD_AND_DRINK" → "Coffee". */
export function prettyDetailed(detailed: string, primary: string) {
  const rest = detailed.startsWith(primary + "_") ? detailed.slice(primary.length + 1) : detailed;
  return rest.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
