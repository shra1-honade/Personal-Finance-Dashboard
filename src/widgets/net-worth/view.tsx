"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/lib/money";
import { ChartTooltip, monthLabel } from "@/components/chart";
import type { NetWorthData } from "./load";

export function NetWorthView({ data }: { data: NetWorthData }) {
  const up = (data.changeCents ?? 0) >= 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div>
          <div className="text-4xl font-semibold tabular-nums">{formatCents(data.currentCents)}</div>
          {data.changeCents !== null && (
            <div className="text-sm text-[var(--text-secondary)]">
              <span aria-hidden>{up ? "▲" : "▼"}</span> {formatCents(Math.abs(data.changeCents))}{" "}
              {up ? "up" : "down"} over {data.series.length - 1} months
            </div>
          )}
        </div>
        <Stat label="Assets" cents={data.assetsCents} />
        <Stat label="Liabilities" cents={data.liabilitiesCents} />
      </div>
      {data.series.length > 1 && (
        <div className="h-56">
          <ResponsiveContainer>
            <AreaChart data={data.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false}
                     tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
              <YAxis tickFormatter={(v) => formatCents(v, "USD", { compact: true })} tickLine={false}
                     axisLine={false} width={64} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--text-secondary)", strokeDasharray: "3 3" }} />
              <Area type="monotone" dataKey="cents" name="Net worth" stroke="var(--series-1)" strokeWidth={2}
                    fill="var(--series-1)" fillOpacity={0.12} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface-1)" }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function Stat({ label, cents }: { label: string; cents: number }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-[var(--text-secondary)]">{label}</div>
      <div className="text-lg tabular-nums">{formatCents(cents)}</div>
    </div>
  );
}
