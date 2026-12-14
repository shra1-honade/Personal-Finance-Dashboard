"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, MessageSquareText, Sparkles } from "lucide-react";
import type { Insight, Severity } from "@/finance/insights";
import { Empty, TONE, type Tone } from "@/components/ui";

const TONE_OF: Record<Severity, Tone> = { alert: "bad", warning: "warn", info: "info", good: "good" };

export function InsightsView({ data }: { data: { insights: Insight[]; max: number } }) {
  const [all, setAll] = useState(false);
  if (!data.insights.length) {
    return <Empty icon={Sparkles} title="Nothing unusual right now">Spending is in line with your own history and your savings target.</Empty>;
  }
  const hidden = Math.max(0, data.insights.length - data.max);
  return (
    <div className="flex flex-col gap-3">
      <ul className="-mx-2 flex flex-col">
        {(all ? data.insights : data.insights.slice(0, data.max)).map((i) => {
          const t = TONE[TONE_OF[i.severity]];
          const body = (
            <div className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors duration-150 group-hover:bg-panel-2">
              <t.Icon aria-hidden className={`mt-0.5 size-[18px] shrink-0 ${t.text}`} />
              <div className="min-w-0 flex-1">
                <div className="font-medium leading-snug"><span className="sr-only">{t.word}: </span>{i.title}</div>
                <div className="mt-0.5 text-sm text-muted">{i.detail}</div>
              </div>
              {i.href && <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />}
            </div>
          );
          return (
            <li key={i.id} className="border-b border-grid last:border-0">
              {i.href ? <Link href={i.href} className="group block rounded-lg">{body}</Link> : body}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-muted">
        <span>Compared with your own history and savings target.</span>
        <span className="flex flex-wrap items-center gap-x-4">
          {hidden > 0 && (
            <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all}
                    className="inline-flex min-h-11 items-center font-medium text-accent hover:underline sm:min-h-8">
              {all ? "Show fewer" : `Show ${hidden} more`}
            </button>
          )}
          <Link href="/chat" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline sm:min-h-8">
            <MessageSquareText aria-hidden className="size-4" />Ask about these
          </Link>
        </span>
      </div>
    </div>
  );
}
