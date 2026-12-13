"use client";
import { formatCents } from "@/lib/money";
import type { PaycheckData } from "./index";

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Status = icon + word, never color alone. */
function Status({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="text-[var(--text-secondary)]">—</span>;
  return ok
    ? <span className="whitespace-nowrap text-emerald-700 dark:text-emerald-400">✓ <span className="text-[var(--text-primary)]">hit</span></span>
    : <span className="whitespace-nowrap text-red-600 dark:text-red-400">✗ <span className="text-[var(--text-primary)]">missed</span></span>;
}

export function PaycheckView({ data }: { data: PaycheckData }) {
  if (!data.periods.length) return <p className="text-sm text-[var(--text-secondary)]">No paychecks detected yet.</p>;
  const { budget, target } = data;
  const current = data.periods.at(-1)!;
  const max = Math.max(...data.periods.map((p) => Math.max(p.incomeCents, p.spendingCents)), 1);
  const over = budget ? budget.remainingCents < 0 : false;

  return (
    <div className="flex flex-col gap-4">
      {budget && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
            <Stat label={`Allowance left (${fmtDate(current.start)} – ${fmtDate(current.end)})`}
                  value={formatCents(budget.remainingCents)}
                  sub={over ? `over by ${formatCents(-budget.remainingCents)}: this paycheck won't hit ${pct(target)}`
                            : `of ${formatCents(budget.allowanceCents)} (${pct(1 - target)} of pay) to stay at ${pct(target)} saved`} />
            {!over && <Stat label="Per day" value={formatCents(budget.perDayCents)} sub={`for ${budget.daysLeft} more day${budget.daysLeft === 1 ? "" : "s"}`} />}
            <Stat label="Moved to savings" value={formatCents(current.movedToSavingsCents)} sub="this paycheck" />
            <Stat label={`Target ${pct(target)}`} value={`${data.hits} of ${data.closed}`} sub="recent paychecks hit it" />
          </div>
          <div className="h-2 rounded bg-[var(--grid)]" role="img"
               aria-label={`${formatCents(budget.spentCents)} spent of ${formatCents(budget.allowanceCents)} allowance`}>
            <div className={`h-full rounded ${over ? "bg-red-500" : "bg-[var(--series-2)]"}`}
                 style={{ width: `${Math.min(100, (budget.spentCents / Math.max(budget.allowanceCents, 1)) * 100)}%` }} />
          </div>
        </div>
      )}
      <table className="w-full text-sm">
        <caption className="sr-only">Income, spending and savings per pay period against the {pct(target)} target</caption>
        <thead className="text-left text-xs uppercase tracking-wide text-[var(--text-secondary)]">
          <tr>
            <th className="py-1 font-medium">Pay period</th>
            <th className="py-1 font-medium">Income vs. spending</th>
            <th className="py-1 text-right font-medium">Left over</th>
            <th className="py-1 text-right font-medium">To savings</th>
            <th className="py-1 text-right font-medium">Rate</th>
            <th className="py-1 pl-3 font-medium">{pct(target)} goal</th>
          </tr>
        </thead>
        <tbody>
          {data.periods.map((p) => (
            <tr key={p.start} className="border-t border-[var(--grid)]"
                title={`Income ${formatCents(p.incomeCents)} · Spending ${formatCents(p.spendingCents)} · Allowance ${formatCents(p.allowanceCents)}`}>
              <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
                {fmtDate(p.start)}{p.isCurrent && <span className="ml-1 text-xs text-[var(--text-secondary)]">(now)</span>}
              </td>
              <td className="w-2/5 py-2 pr-3">
                <div className="relative flex flex-col gap-0.5">
                  <span className="block h-2 rounded-r bg-[var(--series-1)]" style={{ width: `${(p.incomeCents / max) * 100}%` }} />
                  <span className="block h-2 rounded-r bg-[var(--series-2)]" style={{ width: `${(p.spendingCents / max) * 100}%` }} />
                  {/* Allowance marker: spending bar should end left of this tick */}
                  <span className="absolute bottom-0 h-3 w-0.5 bg-[var(--text-primary)]" style={{ left: `${(p.allowanceCents / max) * 100}%` }} />
                </div>
              </td>
              <td className="py-2 text-right tabular-nums">{formatCents(p.netCents)}</td>
              <td className="py-2 text-right tabular-nums">{formatCents(p.movedToSavingsCents)}</td>
              <td className="py-2 text-right tabular-nums">{p.savingsRate === null ? "—" : pct(p.savingsRate)}</td>
              <td className="py-2 pl-3">{p.isCurrent ? <span className="text-xs text-[var(--text-secondary)]">{p.metTarget ? "on track" : "over"}</span> : <Status ok={p.metTarget} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--series-1)]" />Income</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--series-2)]" />Spending</span>
        <span><span className="mr-1 inline-block h-3 w-0.5 bg-[var(--text-primary)] align-middle" />Allowance ({pct(1 - target)} of income)</span>
        <span>Rate = (income − spending) ÷ income. Transfers excluded. <a href="/settings" className="underline">Change target</a></span>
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
