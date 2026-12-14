import { defineWidget } from "../types";
import { computeInsights, type Insight } from "@/finance/insights";
import { InsightsView } from "./view";

export default defineWidget<{ max: number }, { insights: Insight[]; hidden: number }>({
  type: "insights",
  title: "Insights",
  description: "What needs attention: paycheck pace, categories running hot, unusual charges, price increases.",
  size: "md",
  defaultConfig: { max: 6 },
  load: ({ db, now }, { max }) => {
    const all = computeInsights(db, now);
    return { insights: all.slice(0, max), hidden: Math.max(0, all.length - max) };
  },
  Component: InsightsView,
});
