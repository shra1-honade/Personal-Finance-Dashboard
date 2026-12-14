import { sql } from "drizzle-orm";
import { isoDate, startOfMonth } from "@/lib/dates";
import { prettyDetailed } from "@/finance/spending";
import type { WidgetContext } from "../types";
import { effectiveCategory, effectiveDetailed } from "../queries";

export interface SpendingRow { slug: string; name: string; cents: number; children: { name: string; cents: number }[] }
export interface SpendingData { month: string; totalCents: number; rows: SpendingRow[] }

/** This month's spending (positive cents) by category, each with its detailed breakdown. Transfers & income excluded. */
export function loadSpending({ db, now }: WidgetContext, { top }: { top: number }): SpendingData {
  const from = isoDate(startOfMonth(now));
  const to = isoDate(startOfMonth(now, 1));
  const detail = db.all<{ slug: string; name: string; detailed: string | null; cents: number }>(sql`
    SELECT c.slug, c.name, ${effectiveDetailed} AS detailed, -SUM(t.amount_cents) AS cents
    FROM transactions t JOIN categories c ON c.slug = ${effectiveCategory}
    WHERE c.kind = 'expense' AND t.date >= ${from} AND t.date < ${to}
    GROUP BY c.slug, detailed HAVING cents > 0`);

  const bySlug = new Map<string, SpendingRow>();
  for (const d of detail) {
    const row = bySlug.get(d.slug) ?? { slug: d.slug, name: d.name, cents: 0, children: [] };
    row.cents += d.cents;
    row.children.push({ name: d.detailed ? prettyDetailed(d.detailed, d.slug) : "Uncategorized", cents: d.cents });
    bySlug.set(d.slug, row);
  }
  const rows = [...bySlug.values()].sort((a, b) => b.cents - a.cents);
  rows.forEach((r) => r.children.sort((a, b) => b.cents - a.cents));
  const head = rows.slice(0, top);
  const rest = rows.slice(top);
  if (rest.length) head.push({ slug: "_rest", name: "Everything else", cents: rest.reduce((s, r) => s + r.cents, 0),
                               children: rest.map((r) => ({ name: r.name, cents: r.cents })) });
  return { month: from.slice(0, 7), totalCents: rows.reduce((s, r) => s + r.cents, 0), rows: head };
}
