import type { AnyWidget } from "./types";
import netWorth from "./net-worth";
import spendingByCategory from "./spending-by-category";
import cashFlow from "./cash-flow";
import paycheck from "./paycheck";
import recurring from "./recurring";
import insights from "./insights";

/** All available widgets. To add one: create src/widgets/<name>/ and register it here. */
export const WIDGETS: Record<string, AnyWidget> = Object.fromEntries(
  [insights, netWorth, paycheck, spendingByCategory, recurring, cashFlow].map((w) => [w.type, w as AnyWidget]),
);

/** Layout used until the user customizes the dashboard. */
export const DEFAULT_LAYOUT = [
  { type: "paycheck", config: {} },
  { type: "insights", config: {} },
  { type: "net-worth", config: {} },
  { type: "spending-by-category", config: {} },
  { type: "recurring", config: {} },
  { type: "cash-flow", config: {} },
];
