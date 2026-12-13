import { sql } from "drizzle-orm";
import { isoDate, startOfMonth } from "@/lib/dates";
import type { WidgetContext } from "../types";
import { effectiveCategory } from "../queries";

export interface SpendingData {
  month: string;
  totalCents: number;
  rows: { slug: string; name: string; cents: number }[];
}

/** This month's spending (positive cents) by effective category; transfers & income excluded. */
export function loadSpending({ db, now }: WidgetContext, { top }: { top: number }): SpendingData {
  const from = isoDate(startOfMonth(now));
  const to = isoDate(startOfMonth(now, 1));
  const rows = db.all<{ slug: string; name: string; cents: number }>(sql`
    SELECT c.slug, c.name, -SUM(t.amount_cents) AS cents
    FROM transactions t JOIN categories c ON c.slug = ${effectiveCategory}
    WHERE c.kind = 'expense' AND t.date >= ${from} AND t.date < ${to}
    GROUP BY c.slug HAVING cents > 0 ORDER BY cents DESC`);
  const head = rows.slice(0, top);
  const rest = rows.slice(top).reduce((s, r) => s + r.cents, 0);
  if (rest > 0) head.push({ slug: "_rest", name: "Everything else", cents: rest });
  return { month: from.slice(0, 7), totalCents: rows.reduce((s, r) => s + r.cents, 0), rows: head };
}
