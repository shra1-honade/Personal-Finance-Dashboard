import { sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { isoDate } from "@/lib/dates";

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const addDays = (d: string, n: number) => isoDate(new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY));

export type Cadence = "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";
const CADENCES: { cadence: Cadence; min: number; max: number; days: number }[] = [
  { cadence: "weekly", min: 6, max: 8, days: 7 },
  { cadence: "biweekly", min: 13, max: 15, days: 14 },
  { cadence: "monthly", min: 26, max: 35, days: 30.44 },
  { cadence: "quarterly", min: 84, max: 98, days: 91.3 },
  { cadence: "yearly", min: 350, max: 380, days: 365.25 },
];

export interface RecurringCharge {
  merchant: string;
  category: string;           // display name
  kind: "bill" | "subscription";
  cadence: Cadence;
  account: string;
  occurrences: number;
  firstDate: string;
  lastDate: string;
  nextDate: string;           // expected
  lastAmountCents: number;    // positive = cost
  typicalAmountCents: number; // median
  monthlyCostCents: number;   // normalized to a month
  variable: boolean;          // amount varies >10% (utilities)
  priceChange: { fromCents: number; toCents: number; date: string } | null;
  isNew: boolean;             // first seen within ~75 days, with ≥ 45 days of earlier history
  active: boolean;            // seen within 1.5 cycles
}

const BILL_CATEGORIES = new Set(["RENT_AND_UTILITIES", "LOAN_PAYMENTS", "GOVERNMENT_AND_NON_PROFIT", "BANK_FEES"]);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/**
 * Detects recurring charges from expense history: a merchant charged at least 3 times whose gaps
 * match one cadence (≥ 75% of gaps in range). Irregular spending (coffee, groceries) doesn't qualify
 * because its gaps don't cluster. Transfers and income are ignored.
 */
export function detectRecurring(db: DB, now: Date): RecurringCharge[] {
  const today = isoDate(now);
  const rows = db.all<{ merchant: string; date: string; cents: number; slug: string; category: string; account: string }>(sql`
    SELECT COALESCE(t.merchant, t.description) AS merchant, t.date, -t.amount_cents AS cents,
           c.slug, c.name AS category, a.name AS account
    FROM transactions t
    JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    JOIN accounts a ON a.id = t.account_id
    WHERE c.kind = 'expense' AND t.amount_cents < 0 AND t.date >= ${addDays(today, -400)} AND t.pending = 0
    ORDER BY t.date`);

  // "New" only means something if we had history before it started.
  const historyStart = db.get<{ d: string | null }>(sql`SELECT MIN(date) AS d FROM transactions`)?.d ?? today;

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = r.merchant.trim().toLowerCase();
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const out: RecurringCharge[] = [];
  for (const g of groups.values()) {
    // Same-day duplicates count once.
    const byDate = [...new Map(g.map((r) => [r.date, r])).values()];
    if (byDate.length < 3) continue;
    const gaps = byDate.slice(1).map((r, i) => days(byDate[i].date, r.date));
    const m = median(gaps);
    const c = CADENCES.find((x) => m >= x.min && m <= x.max);
    if (!c) continue;
    const inRange = gaps.filter((d) => d >= c.min - 2 && d <= c.max + 2).length;
    if (inRange / gaps.length < 0.75) continue;

    const amounts = byDate.map((r) => r.cents);
    const typical = median(amounts);
    const mean = amounts.reduce((s, x) => s + x, 0) / amounts.length;
    const cv = Math.sqrt(amounts.reduce((s, x) => s + (x - mean) ** 2, 0) / amounts.length) / mean;
    const variable = cv > 0.1;
    const last = byDate.at(-1)!;
    // A price change = amount steps to a new level and stays (not utility-style noise).
    let priceChange: RecurringCharge["priceChange"] = null;
    if (!variable || amounts.slice(0, -1).every((a) => a === amounts[0])) {
      const changeIdx = amounts.findIndex((a, i) => i > 0 && Math.abs(a - amounts[i - 1]) / amounts[i - 1] > 0.02);
      if (changeIdx > 0 && amounts.slice(changeIdx).every((a) => a === amounts[changeIdx])) {
        priceChange = { fromCents: amounts[changeIdx - 1], toCents: amounts[changeIdx], date: byDate[changeIdx].date };
      }
    }
    const step = Math.round(c.days);
    const nextDate = c.cadence === "monthly"
      ? isoDate(new Date(Date.UTC(+last.date.slice(0, 4), +last.date.slice(5, 7), +last.date.slice(8, 10))))
      : addDays(last.date, step);
    out.push({
      merchant: last.merchant, category: last.category,
      kind: BILL_CATEGORIES.has(last.slug) ? "bill" : "subscription",
      cadence: c.cadence, account: last.account, occurrences: byDate.length,
      firstDate: byDate[0].date, lastDate: last.date, nextDate,
      lastAmountCents: last.cents, typicalAmountCents: Math.round(typical),
      monthlyCostCents: Math.round(((variable ? typical : last.cents) * 30.44) / c.days),
      variable, priceChange,
      isNew: days(byDate[0].date, today) <= 75 && days(historyStart, byDate[0].date) >= 45,
      active: days(last.date, today) <= c.days * 1.5 + 3,
    });
  }
  return out.sort((a, b) => Number(b.active) - Number(a.active) || b.monthlyCostCents - a.monthlyCostCents);
}
