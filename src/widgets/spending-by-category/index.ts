import { defineWidget } from "../types";
import { loadSpending } from "./load";
import { SpendingView } from "./view";

export default defineWidget({
  type: "spending-by-category",
  title: "Spending this month",
  description: "Where the money went, by category. Transfers and card payments excluded.",
  size: "md",
  defaultConfig: { top: 6 },
  load: loadSpending,
  Component: SpendingView,
});
