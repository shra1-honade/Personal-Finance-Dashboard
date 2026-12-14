"use client";
import Link from "next/link";
import type { Insight, Severity } from "@/finance/insights";

// Severity = icon + label (never color alone); color only on the icon.
const STYLE: Record<Severity, { icon: string; label: string; cls: string }> = {
  alert: { icon: "⛔", label: "Needs attention", cls: "text-red-600 dark:text-red-400" },
  warning: { icon: "▲", label: "Watch", cls: "text-amber-600 dark:text-amber-400" },
  info: { icon: "ℹ", label: "FYI", cls: "text-[var(--series-1)]" },
  good: { icon: "✓", label: "Good", cls: "text-emerald-700 dark:text-emerald-400" },
};

export function InsightsView({ data }: { data: { insights: Insight[]; hidden: number } }) {
  if (!data.insights.length) return <p className="text-sm text-[var(--text-secondary)]">Nothing unusual. You&apos;re on track.</p>;
  return (
    <div className="flex flex-col gap-2">
      <ul className="grid gap-2 md:grid-cols-2">
        {data.insights.map((i) => {
          const s = STYLE[i.severity];
          const body = (
            <div className="flex h-full gap-3 rounded-lg border border-[var(--grid)] p-3 transition-colors hover:bg-[var(--grid)]/40">
              <span className={`mt-0.5 ${s.cls}`} aria-hidden>{s.icon}</span>
              <div className="min-w-0">
                <div className="text-sm font-medium"><span className="sr-only">{s.label}: </span>{i.title}</div>
                <div className="text-xs text-[var(--text-secondary)]">{i.detail}</div>
              </div>
            </div>
          );
          return <li key={i.id}>{i.href ? <Link href={i.href}>{body}</Link> : body}</li>;
        })}
      </ul>
      <div className="flex justify-between text-xs text-[var(--text-secondary)]">
        <span>{data.hidden > 0 ? `+${data.hidden} more · ` : ""}Measured against your own history and savings target.</span>
        <Link href="/chat" className="underline">Ask about these →</Link>
      </div>
    </div>
  );
}
