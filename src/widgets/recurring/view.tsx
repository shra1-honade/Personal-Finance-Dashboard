"use client";
import { Repeat, TrendingUp } from "lucide-react";
import { formatCents } from "@/lib/money";
import { Empty } from "@/components/ui";
import type { RecurringData } from "./index";

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function RecurringView({ data }: { data: RecurringData }) {
  if (!data.charges.length) {
    return <Empty icon={Repeat} title="No recurring charges found yet">Bills and subscriptions show up here after about three months of history.</Empty>;
  }
  const dueSoon = data.next14.reduce((s, c) => s + c.lastAmountCents, 0);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="display num text-[2rem]">{formatCents(data.monthlyTotalCents)}</span>
          <span className="text-sm text-muted">a month</span>
        </div>
        <p className="mt-1.5 text-[13px] text-muted">
          <span className="num">{formatCents(data.subscriptionsMonthlyCents * 12)}</span> a year on subscriptions.
          {data.next14.length > 0 && <> <span className="num">{formatCents(dueSoon)}</span> due in the next two weeks.</>}
        </p>
      </div>
      <ul className="flex flex-col text-sm">
        {data.charges.map((c) => (
          <li key={c.merchant} className="flex items-start gap-3 border-t border-grid py-2.5"
              title={`${c.category}, ${c.cadence}, ${c.occurrences} charges since ${fmtDate(c.firstDate)}`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate font-medium">{c.merchant}</span>
                {c.isNew && <span className="rounded bg-accent-soft px-1.5 py-px text-[11px] font-medium text-ink">New</span>}
              </div>
              <div className="text-[13px] text-muted">
                {c.kind === "bill" ? "Bill" : "Subscription"}, {c.account}. Next {fmtDate(c.nextDate)}
              </div>
              {c.priceChange && (
                <div className="mt-1 flex items-center gap-1 text-[13px]">
                  <TrendingUp aria-hidden className="size-3.5 text-warn" />
                  <span>Price went up from <span className="num">{formatCents(c.priceChange.fromCents)}</span></span>
                </div>
              )}
            </div>
            <div className="num shrink-0 text-right">
              <div className="font-medium">{c.variable && <span className="text-muted" title="Amount varies">≈ </span>}{formatCents(c.lastAmountCents)}</div>
              <div className="text-[13px] text-muted">{c.cadence}</div>
            </div>
          </li>
        ))}
      </ul>
      {data.stopped.length > 0 && (
        <p className="text-[13px] text-muted">Stopped recently: {data.stopped.map((c) => c.merchant).join(", ")}</p>
      )}
    </div>
  );
}
