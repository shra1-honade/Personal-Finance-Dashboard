import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { currentBudget, payPeriods } from "@/finance/pay-periods";
import { getSavingsTarget } from "@/finance/settings";
import { detectRecurring } from "@/finance/recurring";
import { computeInsights } from "@/finance/insights";
import { spendingBy, type SpendingGroup } from "@/finance/spending";
import { isoDate, lastMonths, startOfMonth } from "@/lib/dates";
import { EFFECTIVE_DETAILED } from "@/db/sql";

/**
 * Read-only finance queries the chat assistant can call. Plain functions (no SDK types) so
 * they're unit-testable; src/chat/agent.ts wraps them as Claude tools. All money is returned
 * in DOLLARS (2-decimal numbers) so the model never has to convert cents.
 */
const usd = (cents: number) => Math.round(cents) / 100;

export function getAccounts(db: DB) {
  return db.all<{ name: string; type: string; subtype: string | null; mask: string | null; balance_cents: number; institution: string }>(sql`
    SELECT a.name, a.type, a.subtype, a.mask, a.balance_cents, i.institution_name AS institution
    FROM accounts a JOIN items i ON i.id = a.item_id WHERE a.hidden = 0 ORDER BY a.kind, a.name`)
    .map(({ balance_cents, ...a }) => ({ ...a, balance: usd(balance_cents) }));
}

export function spendingBreakdown(db: DB, args: { from: string; to: string; group_by: SpendingGroup; category?: string; limit?: number }) {
  const rows = spendingBy(db, { from: args.from, to: args.to, groupBy: args.group_by, category: args.category, limit: args.limit });
  const total = rows.reduce((s, r) => s + r.cents, 0);
  return { from: args.from, to: args.to, total_spent: usd(total),
           rows: rows.map((r) => ({ label: r.label, spent: usd(r.cents), transactions: r.count,
                                     share: total ? Math.round((r.cents / total) * 1000) / 10 : 0 })) };
}

export function searchTransactions(db: DB, a: {
  from?: string; to?: string; text?: string; category?: string; account?: string;
  min_amount?: number; max_amount?: number; direction?: "in" | "out"; limit?: number;
}) {
  const like = (s: string) => `%${s}%`;
  const where = [sql`1 = 1`];
  if (a.from) where.push(sql`t.date >= ${a.from}`);
  if (a.to) where.push(sql`t.date <= ${a.to}`);
  if (a.text) where.push(sql`(t.description LIKE ${like(a.text)} OR t.merchant LIKE ${like(a.text)})`);
  if (a.category) where.push(sql`(c.slug = ${a.category} OR c.name LIKE ${like(a.category)} OR ${EFFECTIVE_DETAILED} LIKE ${like(a.category)})`);
  if (a.account) where.push(sql`a.name LIKE ${like(a.account)}`);
  if (a.min_amount !== undefined) where.push(sql`ABS(t.amount_cents) >= ${Math.round(a.min_amount * 100)}`);
  if (a.max_amount !== undefined) where.push(sql`ABS(t.amount_cents) <= ${Math.round(a.max_amount * 100)}`);
  if (a.direction === "in") where.push(sql`t.amount_cents > 0`);
  if (a.direction === "out") where.push(sql`t.amount_cents < 0`);
  const limit = Math.min(a.limit ?? 50, 200);
  const rows = db.all<{ date: string; description: string; merchant: string | null; amount_cents: number;
                        category: string; kind: string; detailed: string | null; account: string; pending: number }>(sql`
    SELECT t.date, t.description, t.merchant, t.amount_cents, c.name AS category, c.kind,
           ${EFFECTIVE_DETAILED} AS detailed, a.name AS account, t.pending
    FROM transactions t
    JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    JOIN accounts a ON a.id = t.account_id
    WHERE ${sql.join(where, sql` AND `)}
    ORDER BY t.date DESC, t.id DESC LIMIT ${limit + 1}`);
  return {
    truncated: rows.length > limit,
    transactions: rows.slice(0, limit).map((r) => ({
      date: r.date, merchant: r.merchant ?? r.description, amount: usd(r.amount_cents), category: r.category,
      detailed_category: r.detailed, is_transfer: r.kind === "transfer", account: r.account, pending: !!r.pending,
    })),
  };
}

export function getPayPeriods(db: DB, now: Date, count = 6) {
  const target = getSavingsTarget(db);
  const periods = payPeriods(db, now, count, target);
  const cur = periods.at(-1);
  const b = cur?.isCurrent ? currentBudget(cur, target, now) : null;
  return {
    savings_target_pct: Math.round(target * 100),
    current_period_budget: b && {
      allowance: usd(b.allowanceCents), spent: usd(b.spentCents), remaining: usd(b.remainingCents),
      days_left: b.daysLeft, per_day: usd(b.perDayCents),
    },
    periods: periods.map((p) => ({
      start: p.start, end: p.end, is_current: p.isCurrent, income: usd(p.incomeCents), spending: usd(p.spendingCents),
      allowance: usd(p.allowanceCents), left_over: usd(p.netCents), moved_to_savings: usd(p.movedToSavingsCents),
      savings_rate_pct: p.savingsRate === null ? null : Math.round(p.savingsRate * 1000) / 10,
      met_target: p.metTarget,
    })),
  };
}

export function monthlyCashFlow(db: DB, now: Date, months = 6) {
  const from = isoDate(startOfMonth(now, -months + 1));
  const rows = new Map(db.all<{ month: string; income: number; spending: number }>(sql`
    SELECT substr(t.date, 1, 7) AS month,
           SUM(CASE WHEN c.kind = 'income' THEN t.amount_cents ELSE 0 END) AS income,
           -SUM(CASE WHEN c.kind = 'expense' THEN t.amount_cents ELSE 0 END) AS spending
    FROM transactions t JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    WHERE t.date >= ${from} GROUP BY month`).map((r) => [r.month, r]));
  return lastMonths(now, months).map((month) => {
    const r = rows.get(month) ?? { income: 0, spending: 0 };
    return { month, income: usd(r.income), spending: usd(r.spending), left_over: usd(r.income - r.spending) };
  });
}

/**
 * Escape hatch for questions the other tools can't answer. Opens a SEPARATE read-only
 * connection (SQLite enforces it), allows one SELECT/WITH statement, caps rows.
 */
export function runReadOnlySql(dbFile: string, query: string, maxRows = 200) {
  const q = query.trim().replace(/;\s*$/, "");
  if (!/^(select|with)\b/i.test(q) || q.includes(";")) {
    return { error: "Only a single SELECT (or WITH … SELECT) statement is allowed." };
  }
  const ro = new Database(dbFile, { readonly: true, fileMustExist: true });
  try {
    const stmt = ro.prepare(q);
    if (!stmt.reader) return { error: "Statement does not return rows." };
    const rows: unknown[] = [];
    for (const row of stmt.iterate()) { rows.push(row); if (rows.length > maxRows) break; }
    return { truncated: rows.length > maxRows, rows: rows.slice(0, maxRows) };
  } catch (e) {
    return { error: (e as Error).message };
  } finally {
    ro.close();
  }
}

export function getRecurringCharges(db: DB, now: Date) {
  return detectRecurring(db, now).map((c) => ({
    merchant: c.merchant, kind: c.kind, category: c.category, cadence: c.cadence, account: c.account,
    active: c.active, is_new: c.isNew, amount: usd(c.lastAmountCents), monthly_cost: usd(c.monthlyCostCents),
    variable_amount: c.variable, next_expected: c.nextDate, last_charged: c.lastDate, first_seen: c.firstDate,
    price_change: c.priceChange && { from: usd(c.priceChange.fromCents), to: usd(c.priceChange.toCents), on: c.priceChange.date },
  }));
}

export function getInsights(db: DB, now: Date) {
  return computeInsights(db, now).map(({ id, severity, title, detail }) => ({ id, severity, title, detail }));
}
