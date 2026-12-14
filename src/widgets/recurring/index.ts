import { defineWidget } from "../types";
import { detectRecurring, type RecurringCharge } from "@/finance/recurring";
import { RecurringView } from "./view";

export interface RecurringData {
  charges: RecurringCharge[];        // active only
  stopped: RecurringCharge[];        // looked recurring, no charge for 1.5+ cycles
  monthlyTotalCents: number;
  subscriptionsMonthlyCents: number;
  next14: RecurringCharge[];         // due in the next 14 days (≈ this paycheck)
}

export default defineWidget<Record<string, never>, RecurringData>({
  type: "recurring",
  title: "Recurring charges",
  description: "Bills and subscriptions detected from your history, with price changes and what's due next.",
  size: "md",
  defaultConfig: {},
  load: ({ db, now }) => {
    const all = detectRecurring(db, now);
    const charges = all.filter((c) => c.active);
    const in14 = new Date(now.getTime() + 14 * 86_400_000).toISOString().slice(0, 10);
    return {
      charges, stopped: all.filter((c) => !c.active),
      monthlyTotalCents: charges.reduce((s, c) => s + c.monthlyCostCents, 0),
      subscriptionsMonthlyCents: charges.filter((c) => c.kind === "subscription").reduce((s, c) => s + c.monthlyCostCents, 0),
      next14: charges.filter((c) => c.nextDate <= in14).sort((a, b) => a.nextDate.localeCompare(b.nextDate)),
    };
  },
  Component: RecurringView,
});
