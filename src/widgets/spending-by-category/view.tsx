"use client";
import { formatCents } from "@/lib/money";
import type { SpendingData } from "./load";

/** Horizontal bars in plain HTML: one series → one hue, direct value labels, no legend. */
export function SpendingView({ data }: { data: SpendingData }) {
  if (!data.rows.length) return <p className="text-sm text-[var(--text-secondary)]">No spending yet this month.</p>;
  const max = data.rows[0].cents;
  return (
    <div className="flex flex-col gap-3">
      <div className="text-2xl font-semibold tabular-nums">{formatCents(data.totalCents)}</div>
      <ul className="flex flex-col gap-2">
        {data.rows.map((r) => (
          <li key={r.slug} className="group grid grid-cols-[8rem_1fr_5.5rem] items-center gap-3 text-sm"
              title={`${r.name}: ${formatCents(r.cents)} (${Math.round((r.cents / data.totalCents) * 100)}%)`}>
            <span className="truncate text-[var(--text-secondary)]">{r.name}</span>
            <span className="h-3 rounded-r bg-[var(--grid)]">
              <span className="block h-full rounded-r bg-[var(--series-1)] transition-opacity group-hover:opacity-80"
                    style={{ width: `${Math.max(2, (r.cents / max) * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums">{formatCents(r.cents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
