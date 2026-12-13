"use client";
import { useEffect, useRef, useState } from "react";

type Turn = { role: "user" | "assistant"; content: string; tools?: string[]; error?: boolean };

const SUGGESTIONS = [
  "How much did I save from my last paycheck?",
  "Where did my money go this month, down to the detailed category?",
  "How much do I spend on coffee vs. groceries per paycheck?",
  "What subscriptions am I paying for, and on which card?",
  "Am I spending faster than usual this pay period?",
  "Compare my Amex and Capital One spending over the last 3 months.",
];

/** Minimal markdown: **bold**, `code`, "- " bullets, and pipe tables → readable HTML. */
function render(md: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
  const lines = md.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
        i++;
      }
      i--;
      const [head, ...body] = rows;
      out.push(`<table class="my-2 text-sm"><thead><tr>${head.map((c) => `<th class="pr-4 text-left font-medium">${inline(c)}</th>`).join("")}</tr></thead><tbody>${
        body.map((r) => `<tr>${r.map((c) => `<td class="pr-4 tabular-nums">${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    } else if (/^\s*[-*] /.test(l)) out.push(`<div class="pl-4 -indent-3">• ${inline(l.replace(/^\s*[-*] /, ""))}</div>`);
    else if (/^#{1,6} /.test(l)) out.push(`<div class="mt-2 font-semibold">${inline(l.replace(/^#+ /, ""))}</div>`);
    else out.push(l.trim() ? `<p>${inline(l)}</p>` : `<div class="h-2"></div>`);
  }
  return out.join("");
}

export function ChatUI() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  // Braces matter: scrollIntoView may return a Promise, which React would treat as a cleanup fn.
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, busy]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Turn[] = [...turns, { role: "user", content: q }];
    setTurns(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next.filter((t) => !t.error).map(({ role, content }) => ({ role, content })) }),
      });
      const data = await res.json();
      setTurns([...next, res.ok
        ? { role: "assistant", content: data.text, tools: data.toolsUsed }
        : { role: "assistant", content: data.error ?? "Something went wrong.", error: true }]);
    } catch {
      setTurns([...next, { role: "assistant", content: "Network error.", error: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-14rem)] min-h-[28rem] flex-col rounded-xl bg-[var(--surface-1)] shadow-sm">
      <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)}
                      className="rounded-full border border-[var(--grid)] px-3 py-1.5 text-left text-sm text-[var(--text-secondary)] hover:bg-[var(--grid)] hover:text-[var(--text-primary)]">
                {s}
              </button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={t.role === "user" ? "flex justify-end" : ""}>
            {t.role === "user" ? (
              <div className="max-w-[80%] rounded-2xl bg-[var(--series-1)] px-4 py-2 text-sm text-white">{t.content}</div>
            ) : (
              <div className={`max-w-[90%] text-sm leading-relaxed ${t.error ? "text-red-600" : ""}`}>
                <div dangerouslySetInnerHTML={{ __html: render(t.content) }} />
                {!!t.tools?.length && (
                  <div className="mt-1 text-xs text-[var(--text-secondary)]">Looked at: {[...new Set(t.tools)].join(", ")}</div>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="text-sm text-[var(--text-secondary)]">Looking through your transactions…</div>}
        <div ref={bottom} />
      </div>
      <form className="flex gap-2 border-t border-[var(--grid)] p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything about your spending, savings or paychecks…"
               className="flex-1 rounded-md border border-[var(--grid)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--series-1)]" />
        <button disabled={busy || !input.trim()}
                className="rounded-md bg-[var(--series-1)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Send</button>
      </form>
    </div>
  );
}
