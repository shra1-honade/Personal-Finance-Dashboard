import { defineWidget } from "../types";
import { computeInsights, type Insight } from "@/finance/insights";
import { InsightsView } from "./view";

export default defineWidget<{ max: number }, { insights: Insight[]; max: number }>({
  type: "insights",
  title: "Insights",
  description: "What needs attention: categories running hot, unusual charges, price increases, fixed costs.",
  size: "md",
  defaultConfig: { max: 5 },
  load: ({ db, now }, { max }) => ({
    // The paycheck widget already states this paycheck's pace; don't say it twice on the dashboard.
    // (The Ask chat still gets the paycheck insights through get_insights.)
    insights: computeInsights(db, now).filter((i) => !i.id.startsWith("paycheck-")),
    max,
  }),
  Component: InsightsView,
});
