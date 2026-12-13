import { defineWidget } from "../types";
import { payPeriods, type PayPeriod } from "@/finance/pay-periods";
import { PaycheckView } from "./view";

export interface PaycheckData { periods: PayPeriod[]; avgSpendingCents: number | null }

export default defineWidget<{ count: number }, PaycheckData>({
  type: "paycheck",
  title: "Per paycheck",
  description: "Each biweekly pay period: what came in, what was spent, what was left and saved.",
  size: "lg",
  defaultConfig: { count: 6 },
  load: ({ db, now }, { count }) => {
    const periods = payPeriods(db, now, count);
    const closed = periods.filter((p) => !p.isCurrent);
    return {
      periods,
      avgSpendingCents: closed.length ? Math.round(closed.reduce((s, p) => s + p.spendingCents, 0) / closed.length) : null,
    };
  },
  Component: PaycheckView,
});
