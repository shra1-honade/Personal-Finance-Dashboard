"use client";
import { formatCents } from "@/lib/money";
import type { SpendingData } from "./load";

/** Horizontal bars in plain HTML: one series → one hue, direct value labels. Click a row for detail. */
export function SpendingView({ data }: { data: SpendingData }) {
  if (!data.rows.length) return <p className="text-sm text-[var(--text-secondary)]">No spending yet this month.</p>;
  const max = data.rows[0].cents;
  return (
    <div className="flex flex-col gap-3">
      <div className="text-2xl font-semibold tabular-nums">{formatCents(data.totalCents)}</div>
      <ul className="flex flex-col gap-1">
        {data.rows.map((r) => (
          <li key={r.slug}>
            <details className="group">
              <summary className="grid cursor-pointer list-none grid-cols-[8rem_1fr_5.5rem] items-center gap-3 rounded py-1 text-sm hover:bg-[var(--grid)]/40"
                       title={`${r.name}: ${formatCents(r.cents)} (${Math.round((r.cents / data.totalCents) * 100)}%)`}>
                <span className="truncate text-[var(--text-secondary)]">
                  <span className="mr-1 inline-block transition-transform group-open:rotate-90" aria-hidden>›</span>{r.name}
                </span>
                <span className="h-3 rounded-r bg-[var(--grid)]">
                  <span className="block h-full rounded-r bg-[var(--series-1)]" style={{ width: `${Math.max(2, (r.cents / max) * 100)}%` }} />
                </span>
                <span className="text-right tabular-nums">{formatCents(r.cents)}</span>
              </summary>
              <ul className="mb-2 ml-5 mt-1 flex flex-col gap-0.5 text-xs">
                {r.children.map((c) => (
                  <li key={c.name} className="flex justify-between text-[var(--text-secondary)]">
                    <span>{c.name}</span><span className="tabular-nums">{formatCents(c.cents)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      <p className="text-xs text-[var(--text-secondary)]">Click a category to see its breakdown.</p>
    </div>
  );
}
