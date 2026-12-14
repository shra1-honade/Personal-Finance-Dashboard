"use client";
import Link from "next/link";
import { formatCents } from "@/lib/money";
import { Status } from "@/components/ui";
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
  const { budget, target, days, today } = data;
  const current = data.periods.at(-1)!;
  const history = data.periods.filter((p) => !p.isCurrent).reverse();

  return (
    <div className="flex flex-col gap-8">
      {budget && (
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <Headline budget={budget} target={target} end={current.end} />
          <Strip days={days} today={today} allowanceCents={budget.allowanceCents} />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-4 lg:col-span-2">
            <Fact term="Allowance" value={formatCents(budget.allowanceCents)}
                  note={`${pct(1 - target)} of ${formatCents(current.incomeCents)} pay`} />
            <Fact term="Spent so far" value={formatCents(budget.spentCents)}
                  note={`${pct(budget.spentCents / Math.max(budget.allowanceCents, 1))} of allowance`} />
            <Fact term="Moved to savings" value={formatCents(current.movedToSavingsCents)} note="this paycheck" />
            <Fact term={`Hit ${pct(target)}`} value={`${data.hits} of ${data.closed}`}
                  note={<>recent paychecks. <Link href="/settings" className="underline hover:text-ink">Change target</Link></>} />
          </dl>
        </div>
      )}

      {history.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Recent paychecks</h3>
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="num w-full min-w-[560px] text-sm">
              <caption className="sr-only">Income, spending and savings rate for each closed pay period against the {pct(target)} target</caption>
              <thead className="text-left text-[13px] text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-4 font-medium">Pay period</th>
                  <th className="py-2 pr-4 text-right font-medium">Income</th>
                  <th className="py-2 pr-4 text-right font-medium">Spent</th>
                  <th className="py-2 pr-4 text-right font-medium">To savings</th>
                  <th className="py-2 pr-4 text-right font-medium">Saved</th>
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
                    <td className="py-2.5 pr-4 text-right">{formatCents(p.movedToSavingsCents)}</td>
                    <td className="py-2.5 pr-4 text-right font-medium">{p.savingsRate === null ? "n/a" : pct(p.savingsRate)}</td>
                    <td className="py-2.5">
                      {p.metTarget === null ? <span className="text-muted">No income</span>
                        : p.metTarget ? <Status tone="good">Hit</Status> : <Status tone="bad">Missed</Status>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">Saved = (income − spending) ÷ income. Card payments and transfers between your accounts aren&apos;t spending.</p>
        </div>
      )}
    </div>
  );
}

function Headline({ budget, target, end }: { budget: NonNullable<PaycheckData["budget"]>; target: number; end: string }) {
  const over = budget.remainingCents < 0;
  const payday = fmt(nextDay(end), { weekday: "long", month: "short", day: "numeric" });
  return (
    <div className="flex flex-col justify-center gap-3">
      {over ? (
        <>
          <p className="display num text-[clamp(2.5rem,5vw,3.5rem)] text-bad">{formatCents(-budget.remainingCents)}</p>
          <p className="text-lg font-medium leading-snug">over this paycheck&apos;s allowance.</p>
          <p className="max-w-[44ch] text-muted">
            This paycheck won&apos;t reach {pct(target)} saved. Whatever you don&apos;t spend before payday on {payday} still raises what you keep.
          </p>
        </>
      ) : (
        <>
          <p className="display num text-[clamp(2.5rem,5vw,3.5rem)]">{formatCents(budget.remainingCents)}</p>
          <p className="text-lg font-medium leading-snug">left to spend until payday on {payday}.</p>
          <p className="max-w-[44ch] text-muted">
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
 * pace through the allowance. Future days are empty slots so the remaining runway is visible.
 */
function Strip({ days, today, allowanceCents }: { days: PaycheckData["days"]; today: string; allowanceCents: number }) {
  if (!days.length) return null;
  const pace = allowanceCents / days.length;
  const max = Math.max(pace * 1.6, ...days.map((x) => x.cents), 1);
  const H = 132; // plot height in px
  const y = (c: number) => Math.min(1, c / max) * H;
  const label = `Daily spending this pay period. Even pace is ${formatCents(Math.round(pace))} a day.`;
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-muted">
        <figcaption className="text-[13px] font-medium text-ink">Day by day, {fmt(days[0].date)} to {fmt(days.at(-1)!.date)}</figcaption>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5"><span aria-hidden className="inline-block size-2.5 rounded-sm bg-series-2" />Spent that day</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="inline-block w-4 border-t-2 border-dashed border-ink/60" />Even pace, {formatCents(Math.round(pace))} a day</span>
        </span>
      </div>
      <div role="img" aria-label={label}>
        <div className="relative grid gap-[3px]" style={{ ...cols, height: H }}>
          {days.map((day) => {
            const future = day.date > today;
            const isToday = day.date === today;
            return (
              <div key={day.date} title={future ? `${fmt(day.date)}: still ahead` : `${fmt(day.date)}: ${formatCents(day.cents)}`}
                   className={`relative flex items-end rounded-[3px] ${future ? "border border-dashed border-line" : "bg-panel-2"} ${isToday ? "ring-1 ring-ink/50 ring-offset-2 ring-offset-panel" : ""}`}>
                {!future && day.cents > 0 && (
                  <div className="w-full rounded-[3px] bg-series-2" style={{ height: Math.max(2, y(day.cents)) }} />
                )}
              </div>
            );
          })}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/60" style={{ bottom: y(pace) }} />
        </div>
        <div className="mt-2 grid gap-[3px] text-center text-[11px] leading-tight text-muted" style={cols}>
          {days.map((day) => (
            <div key={day.date} className={day.date === today ? "font-semibold text-ink" : ""}>
              <div>{day.date === today ? <><span className="hidden sm:inline">Today</span><span className="sm:hidden">•</span></> : fmt(day.date, { weekday: "narrow" })}</div>
              <div className="num">{d(day.date).getUTCDate()}</div>
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{days.filter((x) => x.date <= today).map((x) => <tr key={x.date}><th>{fmt(x.date)}</th><td>{formatCents(x.cents)}</td></tr>)}</tbody>
      </table>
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
