import { defineWidget } from "../types";
import { loadNetWorth } from "./load";
import { NetWorthView } from "./view";

export default defineWidget({
  type: "net-worth",
  title: "Net worth",
  description: "Assets minus liabilities, with month-end history.",
  size: "lg",
  defaultConfig: { months: 12 },
  load: loadNetWorth,
  Component: NetWorthView,
});
