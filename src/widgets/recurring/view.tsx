"use client";
import { formatCents } from "@/lib/money";
import type { RecurringData } from "./index";

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function RecurringView({ data }: { data: RecurringData }) {
  if (!data.charges.length) return <p className="text-sm text-[var(--text-secondary)]">No recurring charges detected yet (needs about 3 months of history).</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-8 gap-y-1">
        <div>
          <div className="text-2xl font-semibold tabular-nums">{formatCents(data.monthlyTotalCents)}<span className="text-sm font-normal text-[var(--text-secondary)]"> /mo</span></div>
          <div className="text-xs text-[var(--text-secondary)]">all recurring · {formatCents(data.subscriptionsMonthlyCents * 12)}/yr on subscriptions</div>
        </div>
        {!!data.next14.length && (
          <div>
            <div className="text-2xl font-semibold tabular-nums">{formatCents(data.next14.reduce((s, c) => s + c.lastAmountCents, 0))}</div>
            <div className="text-xs text-[var(--text-secondary)]">due in the next 14 days ({data.next14.length})</div>
          </div>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-[var(--grid)] text-sm">
        {data.charges.map((c) => (
          <li key={c.merchant} className="flex items-center gap-3 py-1.5"
              title={`${c.category} · ${c.cadence} · ${c.occurrences} charges since ${fmtDate(c.firstDate)} · ${c.account}`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate">{c.merchant}</span>
                {c.priceChange && (
                  <span className="rounded bg-amber-500/15 px-1.5 text-xs">
                    ▲ {formatCents(c.priceChange.fromCents)} → {formatCents(c.priceChange.toCents)}
                  </span>
                )}
                {c.isNew && <span className="rounded bg-[var(--series-1)]/15 px-1.5 text-xs">new</span>}
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                {c.kind === "bill" ? "Bill" : "Subscription"} · {c.account} · next {fmtDate(c.nextDate)}
              </div>
            </div>
            <div className="text-right tabular-nums">
              {c.variable && <span className="text-xs text-[var(--text-secondary)]">~</span>}
              {formatCents(c.lastAmountCents)}
              <div className="text-xs text-[var(--text-secondary)]">{c.cadence}</div>
            </div>
          </li>
        ))}
      </ul>
      {!!data.stopped.length && (
        <p className="text-xs text-[var(--text-secondary)]">
          Stopped recently: {data.stopped.map((c) => c.merchant).join(", ")}
        </p>
      )}
    </div>
  );
}
