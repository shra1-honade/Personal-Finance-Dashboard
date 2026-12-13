import { sql } from "drizzle-orm";
import { isoDate, lastMonths, startOfMonth } from "@/lib/dates";
import type { WidgetContext } from "../types";

export interface NetWorthData {
  currentCents: number;
  assetsCents: number;
  liabilitiesCents: number;
  changeCents: number | null; // vs. first point in series
  series: { month: string; cents: number }[];
}

/**
 * Month-end net worth = for each account, the latest snapshot on/before month end, summed.
 * Current value comes from live account balances.
 */
export function loadNetWorth({ db, now }: WidgetContext, { months }: { months: number }): NetWorthData {
  const totals = db.get<{ assets: number | null; liabilities: number | null }>(sql`
    SELECT SUM(CASE WHEN balance_cents > 0 THEN balance_cents END) AS assets,
           SUM(CASE WHEN balance_cents < 0 THEN balance_cents END) AS liabilities
    FROM accounts WHERE hidden = 0`);
  const assetsCents = totals?.assets ?? 0;
  const liabilitiesCents = totals?.liabilities ?? 0;
  const currentCents = assetsCents + liabilitiesCents;

  const series = lastMonths(now, months).map((month) => {
    const isCurrent = month === lastMonths(now, 1)[0];
    if (isCurrent) return { month, cents: currentCents };
    const [y, m] = month.split("-").map(Number);
    const monthEnd = isoDate(new Date(startOfMonth(new Date(Date.UTC(y, m - 1, 1)), 1).getTime() - 86_400_000));
    const row = db.get<{ total: number | null; n: number }>(sql`
      SELECT SUM(s.balance_cents) AS total, COUNT(*) AS n
      FROM accounts a
      JOIN balance_snapshots s ON s.account_id = a.id
       AND s.date = (SELECT MAX(date) FROM balance_snapshots WHERE account_id = a.id AND date <= ${monthEnd})
      WHERE a.hidden = 0`);
    return row && row.n > 0 ? { month, cents: row.total ?? 0 } : null;
  }).filter((p): p is { month: string; cents: number } => p !== null);

  return {
    currentCents, assetsCents, liabilitiesCents, series,
    changeCents: series.length > 1 ? currentCents - series[0].cents : null,
  };
}
