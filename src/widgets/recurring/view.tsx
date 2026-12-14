"use client";
import Link from "next/link";
import { Repeat, TrendingUp } from "lucide-react";
import { formatCents } from "@/lib/money";
import { Empty, dataLink } from "@/components/ui";
import type { RecurringData } from "./index";

type Charge = RecurringData["charges"][number];

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function RecurringView({ data }: { data: RecurringData }) {
  if (!data.charges.length) {
    return <Empty icon={Repeat} title="No recurring charges found yet">Bills and subscriptions show up here after about three months of history.</Empty>;
  }
  const dueSoon = data.next14.reduce((s, c) => s + c.lastAmountCents, 0);
  const groups = [
    { title: "Bills", items: data.charges.filter((c) => c.kind === "bill") },
    { title: "Subscriptions", items: data.charges.filter((c) => c.kind !== "bill") },
  ].filter((g) => g.items.length);

  return (
    <div className="flex flex-col gap-5">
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
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title} className="flex flex-col">
          <h3 className="flex justify-between border-b border-line pb-1.5 text-[13px] font-medium text-muted">
            <span>{g.title}</span>
            <span className="num">{formatCents(g.items.reduce((s, c) => s + c.monthlyCostCents, 0))} a month</span>
          </h3>
          <ul className="flex flex-col text-sm">{g.items.map((c) => <Row key={c.merchant} c={c} />)}</ul>
        </section>
      ))}
      {data.stopped.length > 0 && (
        <p className="text-[13px] text-muted">Stopped recently: {data.stopped.map((c) => c.merchant).join(", ")}</p>
      )}
    </div>
  );
}

/** One line per charge: name and amount; underneath only what differs (next date, a non-monthly cadence, the card). */
function Row({ c }: { c: Charge }) {
  return (
    <li className="relative border-b border-grid py-2.5 last:border-0">
      <div className="flex items-baseline gap-3">
        <Link href={`/transactions?q=${encodeURIComponent(c.merchant)}`} className={`${dataLink} min-w-0 flex-1 truncate after:absolute after:inset-0 after:content-['']`}>{c.merchant}</Link>
        {c.isNew && <span className="rounded bg-accent-soft px-1.5 py-px text-[11px] font-medium">New</span>}
        <span className="num font-medium">{c.variable && <span className="text-muted" title="Amount varies">≈ </span>}{formatCents(c.lastAmountCents)}</span>
      </div>
      <div className="text-[13px] text-muted">
        Next {fmtDate(c.nextDate)}{c.cadence !== "monthly" ? `, ${c.cadence}` : ""}, {c.account}
      </div>
      {c.priceChange && (
        <div className="mt-0.5 flex items-center gap-1 text-[13px]">
          <TrendingUp aria-hidden className="size-3.5 text-warn" />
          <span>Up from <span className="num">{formatCents(c.priceChange.fromCents)}</span></span>
        </div>
      )}
    </li>
  );
}
