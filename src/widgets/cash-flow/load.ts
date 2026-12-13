import { sql } from "drizzle-orm";
import { isoDate, lastMonths, startOfMonth } from "@/lib/dates";
import type { WidgetContext } from "../types";
import { effectiveCategory } from "../queries";

export interface CashFlowData {
  months: { month: string; incomeCents: number; expenseCents: number; netCents: number }[];
}

/** Monthly income vs. expenses (both positive). Transfers excluded so card payments don't double-count. */
export function loadCashFlow({ db, now }: WidgetContext, { months }: { months: number }): CashFlowData {
  const keys = lastMonths(now, months);
  const from = isoDate(startOfMonth(now, -months + 1));
  const rows = db.all<{ month: string; income: number; expense: number }>(sql`
    SELECT substr(t.date, 1, 7) AS month,
           SUM(CASE WHEN c.kind = 'income'  THEN t.amount_cents ELSE 0 END) AS income,
           -SUM(CASE WHEN c.kind = 'expense' THEN t.amount_cents ELSE 0 END) AS expense
    FROM transactions t JOIN categories c ON c.slug = ${effectiveCategory}
    WHERE c.kind != 'transfer' AND t.date >= ${from}
    GROUP BY month`);
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  return {
    months: keys.map((month) => {
      const r = byMonth.get(month);
      const incomeCents = r?.income ?? 0, expenseCents = r?.expense ?? 0;
      return { month, incomeCents, expenseCents, netCents: incomeCents - expenseCents };
    }),
  };
}
