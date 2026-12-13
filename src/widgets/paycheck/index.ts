import { defineWidget } from "../types";
import { currentBudget, payPeriods, type CurrentPeriodBudget, type PayPeriod } from "@/finance/pay-periods";
import { getSavingsTarget } from "@/finance/settings";
import { PaycheckView } from "./view";

export interface PaycheckData {
  target: number;
  periods: PayPeriod[];
  budget: CurrentPeriodBudget | null;
  hits: number;               // closed periods that met the target
  closed: number;
}

export default defineWidget<{ count: number }, PaycheckData>({
  type: "paycheck",
  title: "Per paycheck",
  description: "Each biweekly pay period against the savings target: allowance, left over, saved.",
  size: "lg",
  defaultConfig: { count: 6 },
  load: ({ db, now }, { count }) => {
    const target = getSavingsTarget(db);
    const periods = payPeriods(db, now, count, target);
    const current = periods.at(-1);
    const closed = periods.filter((p) => !p.isCurrent);
    return {
      target, periods,
      budget: current?.isCurrent ? currentBudget(current, target, now) : null,
      hits: closed.filter((p) => p.metTarget).length, closed: closed.length,
    };
  },
  Component: PaycheckView,
});
