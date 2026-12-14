"use client";
import Link from "next/link";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { formatCents } from "@/lib/money";
import { Empty } from "@/components/ui";
import type { SpendingData } from "./load";

/** Horizontal bars in plain HTML: one series, one hue, direct value labels. Open a row for detail. */
export function SpendingView({ data }: { data: SpendingData }) {
  if (!data.rows.length) return <Empty icon={ShoppingBag} title="No spending yet this month" />;
  const max = data.rows[0].cents;
  const monthStart = `${data.month}-01`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline gap-2">
        <span className="display num text-[2rem]">{formatCents(data.totalCents)}</span>
        <span className="text-sm text-muted">spent so far</span>
      </div>
      <ul className="-mx-2 flex flex-col">
        {data.rows.map((r) => (
          <li key={r.slug}>
            <details className="group">
              <summary className="grid cursor-pointer list-none grid-cols-[minmax(7rem,11rem)_1fr_5.5rem] items-center gap-3 rounded-md px-2 py-3 text-sm transition-colors duration-150 hover:bg-panel-2 sm:py-1.5 [&::-webkit-details-marker]:hidden"
                       title={`${r.name}: ${formatCents(r.cents)} (${Math.round((r.cents / data.totalCents) * 100)}% of spending)`}>
                <span className="flex min-w-0 items-center gap-1">
                  <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted transition-transform duration-150 group-open:rotate-90" />
                  <span className="truncate">{r.name}</span>
                </span>
                <span className="h-2.5 rounded-sm bg-panel-2">
                  <span className="block h-full rounded-sm bg-series-1" style={{ width: `${Math.max(2, (r.cents / max) * 100)}%` }} />
                </span>
                <span className="num text-right font-medium">{formatCents(r.cents)}</span>
              </summary>
              <ul className="mb-2 ml-[1.6rem] mr-2 mt-1 flex flex-col border-l border-line pl-3 text-[13px]">
                {r.children.map((c) => (
                  <li key={c.name} className="flex justify-between py-0.5 text-muted">
                    <span>{c.name}</span><span className="num">{formatCents(c.cents)}</span>
                  </li>
                ))}
                <li className="pt-1">
                  <Link href={`/transactions?category=${encodeURIComponent(r.slug)}&kind=expense&from=${monthStart}`} className="inline-flex min-h-11 items-center font-medium text-accent hover:underline sm:min-h-0">See transactions</Link>
                </li>
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
