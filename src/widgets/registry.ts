import type { AnyWidget } from "./types";
import netWorth from "./net-worth";
import spendingByCategory from "./spending-by-category";
import cashFlow from "./cash-flow";

/** All available widgets. To add one: create src/widgets/<name>/ and register it here. */
export const WIDGETS: Record<string, AnyWidget> = Object.fromEntries(
  [netWorth, spendingByCategory, cashFlow].map((w) => [w.type, w as AnyWidget]),
);

/** Layout used until the user customizes the dashboard. */
export const DEFAULT_LAYOUT = [
  { type: "net-worth", config: {} },
  { type: "spending-by-category", config: {} },
  { type: "cash-flow", config: {} },
];
