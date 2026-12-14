import { sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { isoDate } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { currentBudget, payPeriods } from "./pay-periods";
import { detectRecurring } from "./recurring";
import { getSavingsTarget } from "./settings";
import { prettyDetailed } from "./spending";
import { EFFECTIVE_DETAILED } from "@/db/sql";

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export type Severity = "alert" | "warning" | "info" | "good";
export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  /** Optional link to the evidence (transactions page with filters). */
  href?: string;
}

const DAY = 86_400_000;
const addDays = (d: string, n: number) => isoDate(new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY));
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (x: number) => `${Math.round(x * 100)}%`;
const RANK: Record<Severity, number> = { alert: 0, warning: 1, info: 2, good: 3 };

/**
 * Rule-based insights in the style of Claude's personal finance advice, measured against the
 * owner's own history and their savings target. Deterministic and testable; the chat can
 * explain any of them further.
 */
export function computeInsights(db: DB, now: Date): Insight[] {
  const out: Insight[] = [];
  const today = isoDate(now);
  const target = getSavingsTarget(db);
  const periods = payPeriods(db, now, 7, target);
  const cur = periods.at(-1);
  const closed = periods.filter((p) => !p.isCurrent);

  // 1. This paycheck vs. allowance, with a straight-line projection.
  if (cur?.isCurrent) {
    const b = currentBudget(cur, target, now);
    const length = Math.round((Date.parse(cur.end) - Date.parse(cur.start)) / DAY) + 1;
    const elapsed = Math.max(1, length - b.daysLeft + 1);
    const projected = Math.round((b.spentCents / elapsed) * length);
    if (b.remainingCents < 0) {
      out.push({ id: "paycheck-over", severity: "alert", title: `Over this paycheck's allowance by ${formatCents(-b.remainingCents)}`,
        detail: `You've spent ${formatCents(b.spentCents)} of a ${formatCents(b.allowanceCents)} allowance (${pct(1 - target)} of pay). This period won't reach ${pct(target)} saved.` });
    } else if (projected > b.allowanceCents && elapsed >= 3) {
      out.push({ id: "paycheck-pace", severity: "warning", title: `On pace to spend ${formatCents(projected)} this paycheck`,
        detail: `That's ${formatCents(projected - b.allowanceCents)} over your ${formatCents(b.allowanceCents)} allowance. Keeping to ${formatCents(b.perDayCents)}/day for the next ${b.daysLeft} days keeps you at ${pct(target)}.` });
    } else {
      out.push({ id: "paycheck-ok", severity: "good", title: `${formatCents(b.remainingCents)} left to spend this paycheck`,
        detail: `${formatCents(b.perDayCents)}/day for ${b.daysLeft} days keeps you at ${pct(target)} saved.` });
    }

    // 2. Detailed categories running hot vs. your average paycheck.
    if (closed.length >= 3) {
      const first = closed[0].start;
      const hist = db.all<{ cat: string; slug: string; period: string; cents: number }>(sql`
        SELECT ${EFFECTIVE_DETAILED} AS cat, c.slug, t.date AS period, -t.amount_cents AS cents
        FROM transactions t JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
        WHERE c.kind = 'expense' AND t.date >= ${first} AND t.date <= ${cur.end}`);
      const avg = new Map<string, number>(); const now$ = new Map<string, number>(); const slugOf = new Map<string, string>();
      for (const h of hist) {
        slugOf.set(h.cat, h.slug);
        if (h.period >= cur.start) now$.set(h.cat, (now$.get(h.cat) ?? 0) + h.cents);
        else avg.set(h.cat, (avg.get(h.cat) ?? 0) + h.cents / closed.length);
      }
      const hot = [...now$].map(([cat, cents]) => ({ cat, cents, avg: avg.get(cat) ?? 0 }))
        .filter((x) => x.avg > 0 && x.cents > x.avg * 1.25 && x.cents - x.avg >= 2500 && slugOf.get(x.cat) !== "RENT_AND_UTILITIES")
        .sort((a, b) => (b.cents - b.avg) - (a.cents - a.avg)).slice(0, 3);
      for (const h of hot) {
        const name = prettyDetailed(h.cat, slugOf.get(h.cat)!);
        out.push({ id: `hot-${h.cat}`, severity: "warning",
          title: `${name}: ${formatCents(h.cents)} so far this paycheck`,
          // Categories with no history are covered by the first-time-merchant rule below.
          detail: `Usually ${formatCents(Math.round(h.avg))} per paycheck, so ${formatCents(Math.round(h.cents - h.avg))} more than normal, with ${Math.round((Date.parse(cur.end) - Date.parse(today)) / DAY)} days to go.`,
          href: `/transactions?category=${encodeURIComponent(h.cat)}&from=${cur.start}` });
      }
    }
  }

  // 3. Unusual charges in the last 14 days: way above that merchant's norm, or a big first-timer.
  //    "First-time" needs ≥ 60 days of earlier history to mean anything (fresh imports).
  const since = addDays(today, -14);
  const historyStart = db.get<{ d: string | null }>(sql`SELECT MIN(date) AS d FROM transactions`)?.d ?? today;
  const enoughHistory = Date.parse(since) - Date.parse(historyStart) >= 60 * DAY;
  const recent = db.all<{ merchant: string; date: string; cents: number; account: string }>(sql`
    SELECT COALESCE(t.merchant, t.description) AS merchant, t.date, -t.amount_cents AS cents, a.name AS account
    FROM transactions t JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    JOIN accounts a ON a.id = t.account_id
    WHERE c.kind = 'expense' AND t.amount_cents < 0 AND t.date >= ${since} ORDER BY t.date DESC`);
  for (const r of recent) {
    const prior = db.all<{ cents: number }>(sql`
      SELECT -amount_cents AS cents FROM transactions
      WHERE COALESCE(merchant, description) = ${r.merchant} AND amount_cents < 0 AND date < ${since}`).map((x) => x.cents);
    const href = `/transactions?q=${encodeURIComponent(r.merchant)}`;
    if (prior.length >= 3) {
      const med = median(prior);
      if (r.cents > med * 2 && r.cents - med >= 2000) {
        out.push({ id: `outlier-${r.merchant}-${r.date}`, severity: "warning", href,
          title: `${r.merchant} ${formatCents(r.cents)} on ${shortDate(r.date)}`,
          detail: `About ${(r.cents / med).toFixed(1)}× your usual ${formatCents(Math.round(med))} there (${r.account}).` });
      }
    } else if (prior.length === 0 && r.cents >= 10000 && enoughHistory) {
      out.push({ id: `first-${r.merchant}-${r.date}`, severity: "info", href,
        title: `New: ${r.merchant} ${formatCents(r.cents)}`,
        detail: `First charge from this merchant (${r.account}, ${shortDate(r.date)}). Expected?` });
    }
  }

  // 4. Recurring: price increases, new subscriptions, and how much fixed costs eat of the allowance.
  const recurring = detectRecurring(db, now).filter((c) => c.active);
  for (const c of recurring) {
    if (c.priceChange && c.priceChange.date >= addDays(today, -60)) {
      const diff = c.priceChange.toCents - c.priceChange.fromCents;
      out.push({ id: `price-${c.merchant}`, severity: "warning", href: `/transactions?q=${encodeURIComponent(c.merchant)}`,
        title: `${c.merchant} went up ${formatCents(c.priceChange.fromCents)} → ${formatCents(c.priceChange.toCents)}`,
        detail: `That's ${formatCents(Math.round((diff * 365.25) / 30.44))} more a year. Still worth it?` });
    }
    if (c.isNew && c.kind === "subscription") {
      out.push({ id: `newsub-${c.merchant}`, severity: "info", href: `/transactions?q=${encodeURIComponent(c.merchant)}`,
        title: `New subscription: ${c.merchant} ${formatCents(c.lastAmountCents)}/${c.cadence === "monthly" ? "mo" : c.cadence}`,
        detail: `Started ${c.firstDate}. ${formatCents(c.monthlyCostCents * 12)} a year if you keep it.` });
    }
  }
  const avgIncome = closed.length ? closed.reduce((s, p) => s + p.incomeCents, 0) / closed.length : 0;
  if (avgIncome > 0 && recurring.length) {
    const fixedPerPaycheck = (recurring.reduce((s, c) => s + c.monthlyCostCents, 0) * 14) / 30.44;
    const allowance = avgIncome * (1 - target);
    const share = fixedPerPaycheck / allowance;
    if (share >= 0.5) {
      const most = Math.max(0, Math.floor((1 - fixedPerPaycheck / avgIncome) * 100));
      out.push({ id: "fixed-costs", severity: share >= 1 ? "alert" : "info",
        href: share >= 1 ? "/settings#target" : undefined,
        title: share >= 1 ? `${pct(target)} isn't reachable with your current bills` : `Recurring bills use ${pct(share)} of your ${pct(1 - target)} allowance`,
        detail: share >= 1
          ? `Fixed costs average ${formatCents(Math.round(fixedPerPaycheck))} per paycheck, more than your typical ${formatCents(Math.round(allowance))} allowance. The most you could save is about ${most}%. See a reachable target in Settings.`
          : `Fixed costs average ${formatCents(Math.round(fixedPerPaycheck))} per paycheck, leaving ${formatCents(Math.round(allowance - fixedPerPaycheck))} for everything else.` });
    }
  }

  // 5. Streak: closed paychecks in a row that hit the target.
  let streak = 0;
  for (const p of [...closed].reverse()) { if (p.metTarget) streak++; else break; }
  if (streak >= 2) out.push({ id: "streak", severity: "good", title: `${streak} paychecks in a row at ${pct(target)}+`, detail: "Keep it going." });

  return out.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}
