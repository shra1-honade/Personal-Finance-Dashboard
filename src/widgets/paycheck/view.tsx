"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import { formatCents } from "@/lib/money";
import { Definitions, Status, linkAction } from "@/components/ui";
import type { PaycheckData } from "./index";

const DAY = 86_400_000;
const d = (s: string) => new Date(`${s}T00:00:00Z`);
const fmt = (s: string, o: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  d(s).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const pct = (x: number) => `${Math.round(x * 100)}%`;
const nextDay = (s: string) => new Date(d(s).getTime() + DAY).toISOString().slice(0, 10);

export function PaycheckView({ data }: { data: PaycheckData }) {
  if (!data.periods.length) {
    return <p className="text-sm text-muted">No paychecks found yet. Paydays are detected from wage deposits once a checking account is imported or connected.</p>;
  }
  const { budget, target, days, today, drivers, targetCheck } = data;
  const current = data.periods.at(-1)!;
  const history = data.periods.filter((p) => !p.isCurrent).reverse();
  const unreachable = targetCheck && !targetCheck.reachable;

  return (
    <div className="flex flex-col gap-8">
      {budget && (
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="flex flex-col gap-5">
            <Headline budget={budget} target={target} end={current.end} />
            {drivers.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h3 className="text-[13px] font-medium text-muted">{budget.remainingCents < 0 ? "Where it went" : "Biggest so far"}</h3>
                <ul className="-mx-2 flex flex-col">
                  {drivers.map((x) => (
                    <li key={x.detailed}>
                      <Link href={x.href} className="group flex min-h-11 items-center gap-3 rounded-md px-2 text-sm transition-colors duration-150 hover:bg-panel-2 sm:min-h-9">
                        <span className="flex-1 font-medium">{x.name}</span>
                        <span className="num">{formatCents(x.cents)}</span>
                        <ChevronRight aria-hidden className="size-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <Strip days={days} today={today} allowanceCents={budget.allowanceCents} />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-4 lg:col-span-2">
            <Fact term="Allowance" value={formatCents(budget.allowanceCents)}
                  note={`${pct(1 - target)} of ${formatCents(current.incomeCents)} pay`} />
            <Fact term="Spent so far" value={formatCents(budget.spentCents)}
                  note={`${pct(budget.spentCents / Math.max(budget.allowanceCents, 1))} of allowance`} />
            <Fact term="Moved to savings" value={formatCents(current.movedToSavingsCents)} note="this paycheck" />
            <Fact term={`Hit ${pct(target)}`} value={`${data.hits} of ${data.closed}`} note="recent paychecks" />
          </dl>
          {unreachable && (
            <div className="flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg bg-panel-2 px-4 py-3 text-sm lg:col-span-2">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-series-1" />
              <p className="min-w-0 flex-1">
                Your recurring bills take about {pct(targetCheck.fixedShare)} of each paycheck, so {pct(target)} can&apos;t be reached right now.
                The most you could save is {pct(targetCheck.maxTarget)}. A target of <strong className="font-semibold">{pct(targetCheck.suggested)}</strong> leaves
                {" "}{pct(targetCheck.maxTarget - targetCheck.suggested)} of pay for groceries, gas and everything else.
              </p>
              <Link href="/settings#target" className={linkAction}>Review target</Link>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Recent paychecks</h3>
          <div className="-mx-5 overflow-x-auto px-5" tabIndex={0} role="region" aria-label="Recent paychecks table, scrolls sideways">
            <table className="num w-full min-w-[600px] text-sm">
              <caption className="sr-only">Income, spending and what each closed pay period kept, against the {pct(target)} target</caption>
              <thead className="text-left text-[13px] text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-4 font-medium">Pay period</th>
                  <th className="py-2 pr-4 text-right font-medium">Income</th>
                  <th className="py-2 pr-4 text-right font-medium">Spent</th>
                  <th className="py-2 pr-4 text-right font-medium">Kept</th>
                  <th className="py-2 pr-4 text-right font-medium">Moved to savings</th>
                  <th className="py-2 font-medium">{pct(target)} target</th>
                </tr>
              </thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p.start} className="border-b border-grid last:border-0">
                    <td className="whitespace-nowrap py-2.5 pr-4">{fmt(p.start)} to {fmt(p.end)}</td>
                    <td className="py-2.5 pr-4 text-right">{formatCents(p.incomeCents)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-right">
                      {formatCents(p.spendingCents)}
                      <span className="ml-1.5 text-xs text-muted">of {formatCents(p.allowanceCents)}</span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-right">
                      <span className="font-medium">{p.savingsRate === null ? "n/a" : pct(p.savingsRate)}</span>
                      <span className="ml-1.5 text-xs text-muted">{formatCents(p.netCents)}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-right">{formatCents(p.movedToSavingsCents)}</td>
                    <td className="py-2.5">
                      {p.metTarget === null ? <span className="text-muted">No income</span>
                        : p.metTarget ? <Status tone="good">Hit</Status> : <Status tone="bad">Missed</Status>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Definitions items={[
            { term: "Allowance", text: <>What you can spend this paycheck and still save {pct(target)}: {pct(1 - target)} of the pay that came in.</> },
            { term: "Even pace", text: "The allowance spread evenly over the 14 days. A day above the dashed line isn't a problem on its own; the total is what counts." },
            { term: "Spending", text: "Purchases and bills. Card payments, transfers between your accounts and money moved to savings aren't spending." },
            { term: "Kept", text: <>Income minus spending, as a share of income. The {pct(target)} target is graded on it. It can be lower than what you moved to savings when a bill like rent came out of money already in checking.</> },
            { term: "Moved to savings", text: "Transfers that landed in a savings account during the pay period." },
          ]} />
        </div>
      )}
    </div>
  );
}

function Headline({ budget, target, end }: { budget: NonNullable<PaycheckData["budget"]>; target: number; end: string }) {
  const over = budget.remainingCents < 0;
  const payday = fmt(nextDay(end), { weekday: "long", month: "short", day: "numeric" });
  return (
    <div className="flex flex-col gap-3">
      {over ? (
        <>
          <p className="display num text-[clamp(2.5rem,5vw,3.5rem)] text-bad">{formatCents(-budget.remainingCents)}</p>
          <p className="text-lg font-medium leading-snug">over this paycheck&apos;s allowance.</p>
          <p className="max-w-[46ch] text-muted">
            This paycheck won&apos;t reach {pct(target)} saved. Whatever you don&apos;t spend before payday on {payday} still raises what you keep.
          </p>
        </>
      ) : (
        <>
          <p className="display num text-[clamp(2.5rem,5vw,3.5rem)]">{formatCents(budget.remainingCents)}</p>
          <p className="text-lg font-medium leading-snug">left to spend until payday on {payday}.</p>
          <p className="max-w-[46ch] text-muted">
            Stay under that and you save {pct(target)} of this paycheck. That&apos;s about{" "}
            <strong className="num font-semibold text-ink">{formatCents(budget.perDayCents)} a day</strong> for the
            {" "}{budget.daysLeft} {budget.daysLeft === 1 ? "day" : "days"} left.
          </p>
        </>
      )}
    </div>
  );
}

/**
 * The pay period as fourteen days. Each column is one day's spending; the dashed line is an even
 * pace through the allowance. Future days are empty slots. Every day is a button: tap, click or
 * arrow-key to it and the readout above shows its amount (today by default).
 */
function Strip({ days, today, allowanceCents }: { days: PaycheckData["days"]; today: string; allowanceCents: number }) {
  const [selected, setSelected] = useState(today);
  if (!days.length) return null;
  const pace = allowanceCents / days.length;
  const max = Math.max(pace * 1.6, ...days.map((x) => x.cents), 1);
  const H = 132; // plot height in px
  const y = (c: number) => Math.min(1, c / max) * H;
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  const sel = days.find((x) => x.date === selected) ?? days[0];
  const selFuture = sel.date > today;

  const move = (i: number) => {
    const next = days[Math.max(0, Math.min(days.length - 1, i))];
    setSelected(next.date);
    document.getElementById(`day-${next.date}`)?.focus();
  };

  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <figcaption className="text-[13px] font-medium">Day by day, {fmt(days[0].date)} to {fmt(days.at(-1)!.date)}</figcaption>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span aria-hidden className="inline-block size-2.5 rounded-sm bg-series-2" />Spent that day</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="inline-block w-4 border-t-2 border-dashed border-ink/60" />Even pace, {formatCents(Math.round(pace))} a day</span>
        </span>
      </div>
      <p aria-live="polite" className="num text-sm">
        <span className="font-medium">{sel.date === today ? "Today" : fmt(sel.date, { weekday: "short", month: "short", day: "numeric" })}:</span>{" "}
        {selFuture ? <span className="text-muted">still ahead</span>
          : <>{formatCents(sel.cents)}{" "}<span className="text-muted">
              {sel.cents > pace ? `${formatCents(Math.round(sel.cents - pace))} over even pace` : sel.cents === 0 ? "no spending" : "under even pace"}
            </span></>}
      </p>
      <div>
        <div role="group" aria-label="Spending by day. Use arrow keys to move between days." className="relative grid gap-[3px]" style={{ ...cols, height: H }}>
          {days.map((day, i) => {
            const future = day.date > today;
            const isSel = day.date === sel.date;
            return (
              <button key={day.date} id={`day-${day.date}`} type="button"
                      tabIndex={isSel ? 0 : -1}
                      aria-pressed={isSel}
                      aria-label={`${fmt(day.date, { weekday: "long", month: "short", day: "numeric" })}: ${future ? "still ahead" : formatCents(day.cents)}`}
                      onClick={() => setSelected(day.date)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowRight") { e.preventDefault(); move(i + 1); }
                        if (e.key === "ArrowLeft") { e.preventDefault(); move(i - 1); }
                        if (e.key === "Home") { e.preventDefault(); move(0); }
                        if (e.key === "End") { e.preventDefault(); move(days.length - 1); }
                      }}
                      className={`relative flex cursor-pointer items-end rounded-[3px] transition-colors duration-150 ${
                        future ? "border border-dashed border-line hover:bg-panel-2/60" : "bg-panel-2 hover:bg-grid"} ${
                        isSel ? "ring-2 ring-ink/70 ring-offset-1 ring-offset-panel" : ""}`}>
                {!future && day.cents > 0 && (
                  <span className="block w-full rounded-[3px] bg-series-2" style={{ height: Math.max(2, y(day.cents)) }} />
                )}
              </button>
            );
          })}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/60" style={{ bottom: y(pace) }} />
        </div>
        <div aria-hidden className="mt-2 grid gap-[3px] text-center text-[11px] leading-tight text-muted" style={cols}>
          {days.map((day) => (
            <div key={day.date} className={day.date === today ? "font-semibold text-ink" : ""}>
              <div>{day.date === today ? <><span className="hidden sm:inline">Today</span><span className="sm:hidden">Now</span></> : fmt(day.date, { weekday: "narrow" })}</div>
              <div className="num">{d(day.date).getUTCDate()}</div>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

function Fact({ term, value, note }: { term: string; value: string; note: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[13px] text-muted">{term}</dt>
      <dd className="num text-lg font-semibold">{value}</dd>
      <dd className="text-xs text-muted">{note}</dd>
    </div>
  );
}
