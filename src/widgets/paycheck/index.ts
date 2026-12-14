import { sql } from "drizzle-orm";
import { defineWidget } from "../types";
import { currentBudget, dailySpending, payPeriods, type CurrentPeriodBudget, type PayPeriod } from "@/finance/pay-periods";
import { getSavingsTarget } from "@/finance/settings";
import { checkTarget, type TargetCheck } from "@/finance/target";
import { prettyDetailed } from "@/finance/spending";
import { EFFECTIVE_CATEGORY, EFFECTIVE_DETAILED } from "@/db/sql";
import { isoDate } from "@/lib/dates";
import { PaycheckView } from "./view";

export interface PaycheckData {
  target: number;
  periods: PayPeriod[];
  budget: CurrentPeriodBudget | null;
  hits: number;               // closed periods that met the target
  closed: number;
  /** Current period, one entry per day (future days included at 0). */
  days: { date: string; cents: number }[];
  today: string;
  /** Biggest detailed categories so far this paycheck: what's driving the number. */
  drivers: { name: string; detailed: string; cents: number; href: string }[];
  targetCheck: TargetCheck | null;
}

export default defineWidget<{ count: number }, PaycheckData>({
  type: "paycheck",
  title: "This paycheck",
  description: "Each biweekly pay period against the savings target: allowance, left over, saved.",
  size: "lg",
  defaultConfig: { count: 6 },
  load: ({ db, now }, { count }) => {
    const target = getSavingsTarget(db);
    const periods = payPeriods(db, now, count, target);
    const current = periods.at(-1);
    const closed = periods.filter((p) => !p.isCurrent);
    const today = isoDate(now);
    const drivers = current?.isCurrent
      ? db.all<{ primary: string; detailed: string; cents: number }>(sql`
          SELECT ${EFFECTIVE_CATEGORY} AS "primary", ${EFFECTIVE_DETAILED} AS detailed, -SUM(t.amount_cents) AS cents
          FROM transactions t JOIN categories c ON c.slug = ${EFFECTIVE_CATEGORY}
          WHERE c.kind = 'expense' AND t.date >= ${current.start} AND t.date <= ${today}
          GROUP BY detailed HAVING cents > 0 ORDER BY cents DESC LIMIT 3`).map((r) => ({
            name: prettyDetailed(r.detailed, r.primary), detailed: r.detailed, cents: r.cents,
            href: `/transactions?category=${encodeURIComponent(r.detailed)}&kind=expense&from=${current.start}&to=${current.end}`,
          }))
      : [];
    return {
      target, periods,
      budget: current?.isCurrent ? currentBudget(current, target, now) : null,
      hits: closed.filter((p) => p.metTarget).length, closed: closed.length,
      days: current?.isCurrent ? dailySpending(db, current.start, current.end) : [],
      today, drivers, targetCheck: checkTarget(db, now),
    };
  },
  Component: PaycheckView,
});
