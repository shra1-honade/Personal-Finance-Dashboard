"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { recategorize } from "@/app/transactions/actions";

export interface CategoryOption { slug: string; name: string; kind: string }

/** Inline category editor. "Every … charge" creates a rule so future charges follow. */
export function CategorySelect({ id, current, merchant, options, overridden }: {
  id: number; current: string; merchant: string; options: CategoryOption[]; overridden: boolean;
}) {
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const save = (all: boolean) => start(async () => {
    if (!choice) return;
    const r = await recategorize({ id, category: choice, merchantPattern: all ? merchant : undefined });
    setMsg(all ? `Rule saved, ${r.changed} updated` : "Category saved");
    setChoice(null);
  });

  const chip = "rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 disabled:opacity-50";
  return (
    <div className="flex flex-col gap-1.5">
      <select aria-label={`Category for ${merchant}`} disabled={pending} value={choice ?? current}
              onChange={(e) => { setChoice(e.target.value === current ? null : e.target.value); setMsg(null); }}
              className={`-ml-1.5 max-w-[13rem] cursor-pointer rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm transition-colors duration-150 hover:border-line hover:bg-panel focus:border-accent focus:outline-none ${overridden ? "font-medium text-ink" : "text-ink/85"}`}>
        {(["expense", "income", "transfer"] as const).map((k) => (
          <optgroup key={k} label={k === "expense" ? "Spending" : k[0].toUpperCase() + k.slice(1)}>
            {options.filter((o) => o.kind === k).map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
          </optgroup>
        ))}
      </select>
      {choice && (
        <div className="flex flex-wrap gap-1.5">
          <button disabled={pending} onClick={() => save(false)} className={`${chip} bg-accent text-accent-ink hover:brightness-110`}>Only this one</button>
          <button disabled={pending} onClick={() => save(true)} className={`${chip} border border-line bg-panel hover:bg-panel-2`}>Every {merchant} charge</button>
          <button disabled={pending} onClick={() => setChoice(null)} className={`${chip} text-muted hover:text-ink`}>Cancel</button>
        </div>
      )}
      {msg && <span role="status" className="flex items-center gap-1 text-xs text-muted"><Check aria-hidden className="size-3.5 text-good" />{msg}</span>}
    </div>
  );
}
