import { sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { isoDate } from "@/lib/dates";

const DAY = 86_400_000;
const addDays = (d: string, n: number) => isoDate(new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY));

export interface PayPeriod {
  start: string;              // payday (inclusive)
  end: string;                // day before next payday (inclusive); projected for the open period
  isCurrent: boolean;
  incomeCents: number;        // all income in the period (wages + interest…)
  spendingCents: number;      // expenses, positive; transfers excluded
  netCents: number;           // income − spending ("what this paycheck left over")
  movedToSavingsCents: number;// transfers landing in savings accounts
  savingsRate: number | null; // net / income
}

/**
 * Paydays = dates of wage deposits (Plaid INCOME_WAGES). Falls back to large INCOME deposits
 * when detailed categories are missing. Each period runs payday → day before the next payday.
 */
export function payPeriods(db: DB, now: Date, count = 6): PayPeriod[] {
  let paydays = db.all<{ date: string }>(sql`
    SELECT DISTINCT date FROM transactions
    WHERE category_detailed = 'INCOME_WAGES' AND amount_cents > 0 ORDER BY date`).map((r) => r.date);
  if (paydays.length < 2) {
    paydays = db.all<{ date: string }>(sql`
      SELECT DISTINCT date FROM transactions t
      WHERE COALESCE(t.category_override, t.category) = 'INCOME'
        AND amount_cents >= 0.5 * (SELECT MAX(amount_cents) FROM transactions
                                   WHERE COALESCE(category_override, category) = 'INCOME')
      ORDER BY date`).map((r) => r.date);
  }
  const today = isoDate(now);
  paydays = paydays.filter((d) => d <= today).slice(-count);
  if (!paydays.length) return [];

  return paydays.map((start, i) => {
    const isCurrent = i === paydays.length - 1;
    const end = isCurrent ? addDays(start, 13) : addDays(paydays[i + 1], -1);
    const row = db.get<{ income: number; spending: number; saved: number }>(sql`
      SELECT
        COALESCE(SUM(CASE WHEN c.kind = 'income'  THEN t.amount_cents END), 0) AS income,
        COALESCE(-SUM(CASE WHEN c.kind = 'expense' THEN t.amount_cents END), 0) AS spending,
        COALESCE(SUM(CASE WHEN c.kind = 'transfer' AND a.subtype = 'savings' AND t.amount_cents > 0
                          THEN t.amount_cents END), 0) AS saved
      FROM transactions t
      JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
      JOIN accounts a ON a.id = t.account_id
      WHERE t.date >= ${start} AND t.date <= ${end}`)!;
    const net = row.income - row.spending;
    return {
      start, end, isCurrent, incomeCents: row.income, spendingCents: row.spending, netCents: net,
      movedToSavingsCents: row.saved, savingsRate: row.income > 0 ? net / row.income : null,
    };
  });
}
