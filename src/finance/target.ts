import type { DB } from "@/db/client";
import { payPeriods } from "./pay-periods";
import { detectRecurring } from "./recurring";
import { getSavingsTarget } from "./settings";

/** Share of pay left for everyday spending (groceries, gas, eating out) when suggesting a target. */
export const EVERYDAY_BUFFER = 0.1;

export interface TargetCheck {
  target: number;
  avgIncomeCents: number;          // average take-home per closed paycheck
  fixedPerPaycheckCents: number;   // active recurring bills and subscriptions, per 14 days
  fixedShare: number;              // fixed ÷ income
  /** The most you could save if you spent nothing beyond fixed bills. */
  maxTarget: number;
  /** Max minus room for everyday spending, rounded down to 5%. */
  suggested: number;
  reachable: boolean;              // target ≤ maxTarget
}

/**
 * Is the savings target reachable at all, given recurring bills? Uses the same per-paycheck
 * fixed-cost estimate as the Insights card. Null until there's a closed paycheck and recurring history.
 */
export function checkTarget(db: DB, now: Date): TargetCheck | null {
  const target = getSavingsTarget(db);
  const closed = payPeriods(db, now, 7, target).filter((p) => !p.isCurrent);
  const recurring = detectRecurring(db, now).filter((c) => c.active);
  if (!closed.length || !recurring.length) return null;
  const avgIncomeCents = closed.reduce((s, p) => s + p.incomeCents, 0) / closed.length;
  if (avgIncomeCents <= 0) return null;
  const fixedPerPaycheckCents = (recurring.reduce((s, c) => s + c.monthlyCostCents, 0) * 14) / 30.44;
  const fixedShare = fixedPerPaycheckCents / avgIncomeCents;
  const maxTarget = Math.max(0, Math.floor((1 - fixedShare) * 100) / 100);
  const suggested = Math.max(0, Math.floor((maxTarget - EVERYDAY_BUFFER) * 20) / 20);
  return {
    target, avgIncomeCents: Math.round(avgIncomeCents), fixedPerPaycheckCents: Math.round(fixedPerPaycheckCents),
    fixedShare, maxTarget, suggested, reachable: target <= maxTarget + 1e-9,
  };
}
