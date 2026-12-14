import { sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { isoDate } from "@/lib/dates";
import { DEFAULT_SAVINGS_TARGET } from "./settings";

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
  /** Spending allowance that still hits the target: income × (1 − target). */
  allowanceCents: number;
  /** Closed periods: rate ≥ target. Current period: spending so far ≤ allowance. */
  metTarget: boolean | null;
}

/** Live budget for the open pay period, so "can I afford this?" has a number. */
export interface CurrentPeriodBudget {
  target: number;
  allowanceCents: number;
  spentCents: number;
  remainingCents: number;     // negative = over budget
  daysLeft: number;           // including today
  perDayCents: number;        // remaining ÷ days left (0 if over)
}

export function currentBudget(p: PayPeriod, target: number, now: Date): CurrentPeriodBudget {
  const daysLeft = Math.max(1, Math.round((Date.parse(`${p.end}T00:00:00Z`) - Date.parse(`${isoDate(now)}T00:00:00Z`)) / DAY) + 1);
  const remaining = p.allowanceCents - p.spendingCents;
  return { target, allowanceCents: p.allowanceCents, spentCents: p.spendingCents, remainingCents: remaining,
           daysLeft, perDayCents: remaining > 0 ? Math.floor(remaining / daysLeft) : 0 };
}

/**
 * Paydays = dates of wage deposits (Plaid INCOME_WAGES). Falls back to large INCOME deposits
 * when detailed categories are missing. Each period runs payday → day before the next payday.
 */
export function payPeriods(db: DB, now: Date, count = 6, target = DEFAULT_SAVINGS_TARGET): PayPeriod[] {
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
    const savingsRate = row.income > 0 ? net / row.income : null;
    const allowanceCents = Math.round(row.income * (1 - target));
    return {
      start, end, isCurrent, incomeCents: row.income, spendingCents: row.spending, netCents: net,
      movedToSavingsCents: row.saved, savingsRate, allowanceCents,
      metTarget: isCurrent ? row.spending <= allowanceCents : savingsRate === null ? null : savingsRate >= target - 1e-9,
    };
  });
}

/** Spending per calendar day across a pay period (every day present, 0 when nothing was spent). */
export function dailySpending(db: DB, start: string, end: string): { date: string; cents: number }[] {
  const rows = db.all<{ date: string; cents: number }>(sql`
    SELECT t.date, -SUM(t.amount_cents) AS cents
    FROM transactions t JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    WHERE c.kind = 'expense' AND t.date >= ${start} AND t.date <= ${end}
    GROUP BY t.date`);
  const byDate = new Map(rows.map((r) => [r.date, r.cents]));
  const days: { date: string; cents: number }[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push({ date: d, cents: byDate.get(d) ?? 0 });
  return days;
}
