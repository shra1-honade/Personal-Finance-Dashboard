"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/lib/money";
import { ChartTooltip, monthLabel } from "@/components/chart";
import type { CashFlowData } from "./load";

export function CashFlowView({ data }: { data: CashFlowData }) {
  const last = data.months.at(-1);
  return (
    <div className="flex flex-col gap-3">
      {last && (
        <div className="text-sm text-[var(--text-secondary)]">
          This month net:{" "}
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">{formatCents(last.netCents)}</span>
        </div>
      )}
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data.months} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false}
                   tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
            <YAxis tickFormatter={(v) => formatCents(v, "USD", { compact: true })} tickLine={false}
                   axisLine={false} width={64} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--grid)", opacity: 0.5 }} />
            <Legend itemSorter={null} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
            <Bar dataKey="incomeCents" name="Income" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Bar dataKey="expenseCents" name="Expenses" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
