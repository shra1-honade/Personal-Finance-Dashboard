"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/lib/money";
import { ChartTooltip, monthLabel } from "@/components/chart";
import type { CashFlowData } from "./load";

export function CashFlowView({ data }: { data: CashFlowData }) {
  const last = data.months.at(-1);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        {last && (
          <p className="text-sm text-muted">
            This month so far: <span className="num font-semibold text-ink">{formatCents(last.netCents)}</span> {last.netCents >= 0 ? "more in than out" : "more out than in"}.
          </p>
        )}
        <div className="flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-series-1" />Income</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-series-2" />Spending</span>
        </div>
      </div>
      <div className="h-60">
        <ResponsiveContainer>
          <BarChart data={data.months} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false}
                   tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <YAxis tickFormatter={(v) => formatCents(v, "USD", { compact: true })} tickLine={false}
                   axisLine={false} width={56} tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--grid)", opacity: 0.6 }} />
            <Bar isAnimationActive={false} dataKey="incomeCents" name="Income" fill="var(--series-1)" radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Bar isAnimationActive={false} dataKey="expenseCents" name="Spending" fill="var(--series-2)" radius={[3, 3, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
