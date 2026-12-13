"use client";
import { formatCents } from "@/lib/money";
import type { PaycheckData } from "./index";

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function PaycheckView({ data }: { data: PaycheckData }) {
  if (!data.periods.length) return <p className="text-sm text-[var(--text-secondary)]">No paychecks detected yet.</p>;
  const current = data.periods.at(-1)!;
  const pace = data.avgSpendingCents ? current.spendingCents / data.avgSpendingCents : null;
  const max = Math.max(...data.periods.map((p) => Math.max(p.incomeCents, p.spendingCents)), 1);

  return (
    <div className="flex flex-col gap-4">
      {current.isCurrent && (
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <Stat label={`This paycheck (${fmtDate(current.start)} – ${fmtDate(current.end)})`}
                value={formatCents(current.spendingCents)} sub="spent so far" />
          <Stat label="Moved to savings" value={formatCents(current.movedToSavingsCents)} sub="this period" />
          {pace !== null && (
            <Stat label="Pace vs. your average" value={`${Math.round(pace * 100)}%`}
                  sub={`of ${formatCents(data.avgSpendingCents!)} typical spend`} />
          )}
        </div>
      )}
      <table className="w-full text-sm">
        <caption className="sr-only">Income, spending and savings per pay period</caption>
        <thead className="text-left text-xs uppercase tracking-wide text-[var(--text-secondary)]">
          <tr>
            <th className="py-1 font-medium">Pay period</th>
            <th className="py-1 font-medium">Income vs. spending</th>
            <th className="py-1 text-right font-medium">Left over</th>
            <th className="py-1 text-right font-medium">To savings</th>
            <th className="py-1 text-right font-medium">Rate</th>
          </tr>
        </thead>
        <tbody>
          {data.periods.map((p) => (
            <tr key={p.start} className="border-t border-[var(--grid)]"
                title={`Income ${formatCents(p.incomeCents)} · Spending ${formatCents(p.spendingCents)}`}>
              <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
                {fmtDate(p.start)}{p.isCurrent && <span className="ml-1 text-xs text-[var(--text-secondary)]">(now)</span>}
              </td>
              <td className="w-1/2 py-2 pr-3">
                <div className="flex flex-col gap-0.5">
                  <span className="block h-2 rounded-r bg-[var(--series-1)]" style={{ width: `${(p.incomeCents / max) * 100}%` }} />
                  <span className="block h-2 rounded-r bg-[var(--series-2)]" style={{ width: `${(p.spendingCents / max) * 100}%` }} />
                </div>
              </td>
              <td className="py-2 text-right tabular-nums">{formatCents(p.netCents)}</td>
              <td className="py-2 text-right tabular-nums">{formatCents(p.movedToSavingsCents)}</td>
              <td className="py-2 text-right tabular-nums">{p.savingsRate === null ? "—" : `${Math.round(p.savingsRate * 100)}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex gap-4 text-xs text-[var(--text-secondary)]">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--series-1)]" />Income</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--series-2)]" />Spending</span>
        <span>Left over = income − spending (transfers excluded). Rate = left over ÷ income.</span>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-[var(--text-secondary)]">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-[var(--text-secondary)]">{sub}</div>
    </div>
  );
}
