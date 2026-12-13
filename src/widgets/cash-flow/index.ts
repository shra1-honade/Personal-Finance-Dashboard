import { defineWidget } from "../types";
import { loadCashFlow } from "./load";
import { CashFlowView } from "./view";

export default defineWidget({
  type: "cash-flow",
  title: "Cash flow",
  description: "Monthly income vs. expenses.",
  size: "md",
  defaultConfig: { months: 6 },
  load: loadCashFlow,
  Component: CashFlowView,
});
