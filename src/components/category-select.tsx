"use client";
import { useState, useTransition } from "react";
import { recategorize } from "@/app/transactions/actions";

export interface CategoryOption { slug: string; name: string; kind: string }

/** Inline category editor. "Apply to merchant" creates a rule so future charges follow. */
export function CategorySelect({ id, current, merchant, options, overridden }: {
  id: number; current: string; merchant: string; options: CategoryOption[]; overridden: boolean;
}) {
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const save = (all: boolean) => start(async () => {
    if (!choice) return;
    const r = await recategorize({ id, category: choice, merchantPattern: all ? merchant : undefined });
    setMsg(all ? `Rule saved · ${r.changed} updated` : "Saved");
    setChoice(null);
  });

  return (
    <div className="flex flex-col gap-1">
      <select aria-label={`Category for ${merchant}`} disabled={pending} value={choice ?? current}
              onChange={(e) => { setChoice(e.target.value === current ? null : e.target.value); setMsg(null); }}
              className={`max-w-[12rem] rounded border border-transparent bg-transparent py-0.5 text-sm hover:border-[var(--grid)] ${overridden ? "font-medium" : "text-[var(--text-secondary)]"}`}>
        {(["expense", "income", "transfer"] as const).map((k) => (
          <optgroup key={k} label={k[0].toUpperCase() + k.slice(1)}>
            {options.filter((o) => o.kind === k).map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
          </optgroup>
        ))}
      </select>
      {choice && (
        <div className="flex gap-1 text-xs">
          <button onClick={() => save(false)} className="rounded bg-[var(--series-1)] px-2 py-0.5 text-white">Just this one</button>
          <button onClick={() => save(true)} className="rounded border border-[var(--grid)] px-2 py-0.5">All from “{merchant}”</button>
        </div>
      )}
      {msg && <span className="text-xs text-[var(--text-secondary)]">✓ {msg}</span>}
    </div>
  );
}
