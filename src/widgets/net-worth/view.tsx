"use client";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { formatCents } from "@/lib/money";
import { ChartTooltip, monthLabel } from "@/components/chart";
import type { NetWorthData } from "./load";

export function NetWorthView({ data }: { data: NetWorthData }) {
  const up = (data.changeCents ?? 0) >= 0;
  const Trend = up ? TrendingUp : TrendingDown;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="display num text-[2.5rem]">{formatCents(data.currentCents)}</div>
        {data.changeCents !== null && (
          <div className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <Trend aria-hidden className={`size-4 ${up ? "text-good" : "text-bad"}`} />
            <span><span className="num font-medium text-ink">{formatCents(Math.abs(data.changeCents))}</span> {up ? "up" : "down"} over {data.series.length - 1} months</span>
          </div>
        )}
      </div>
      {data.series.length > 1 && (
        <div className="h-36">
          <ResponsiveContainer>
            <AreaChart data={data.series} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
              <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false} interval="preserveStartEnd"
                     tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis hide domain={["dataMin", "dataMax"]} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }} />
              <Area isAnimationActive={false} type="monotone" dataKey="cents" name="Net worth" stroke="var(--series-1)" strokeWidth={2}
                    fill="var(--series-1)" fillOpacity={0.1} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--panel)" }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      <dl className="num grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
        <div><dt className="text-[13px] text-muted">Assets</dt><dd className="font-semibold">{formatCents(data.assetsCents)}</dd></div>
        <div><dt className="text-[13px] text-muted">Owed on cards</dt><dd className="font-semibold">{formatCents(Math.abs(data.liabilitiesCents))}</dd></div>
      </dl>
    </div>
  );
}
