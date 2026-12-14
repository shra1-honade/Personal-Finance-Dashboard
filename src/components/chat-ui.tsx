"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, CircleAlert, Database, MessageSquareText } from "lucide-react";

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
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, '<code class="rounded bg-[var(--panel-2)] px-1 text-[0.92em]">$1</code>');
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
      out.push(`<table class="num my-3 w-full text-sm"><thead><tr>${head.map((c) => `<th class="border-b border-[var(--line)] py-1.5 pr-4 text-left font-medium text-[var(--muted)]">${inline(c)}</th>`).join("")}</tr></thead><tbody>${
        body.map((r) => `<tr>${r.map((c) => `<td class="border-b border-[var(--grid)] py-1.5 pr-4">${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    } else if (/^\s*[-*] /.test(l)) out.push(`<div class="relative pl-4 before:absolute before:left-1 before:top-[0.6em] before:size-1 before:rounded-full before:bg-[var(--muted)]">${inline(l.replace(/^\s*[-*] /, ""))}</div>`);
    else if (/^#{1,6} /.test(l)) out.push(`<div class="mt-3 font-semibold">${inline(l.replace(/^#+ /, ""))}</div>`);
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
        : { role: "assistant", content: data.error ?? "The question couldn't be answered. Try again in a moment.", error: true }]);
    } catch {
      setTurns([...next, { role: "assistant", content: "Couldn't reach the server. Check that the app is still running, then ask again.", error: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-13rem)] min-h-[30rem] flex-col overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex-1 overflow-y-auto" aria-live="polite">
        <div className="mx-auto flex max-w-[72ch] flex-col gap-6 px-5 py-6">
          {turns.length === 0 && (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted">Try one of these, or ask your own question below.</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button onClick={() => send(s)}
                            className="flex h-full w-full items-start gap-2.5 rounded-lg border border-line px-3.5 py-3 text-left text-sm transition-colors duration-150 hover:border-accent/50 hover:bg-panel-2">
                      <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {turns.map((t, i) => t.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-accent-soft px-4 py-2.5 text-[15px]">{t.content}</div>
            </div>
          ) : t.error ? (
            <div key={i} role="alert" className="flex items-start gap-2.5 rounded-lg border border-line bg-bad-soft px-4 py-3 text-sm">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-bad" />
              <div>{t.content}</div>
            </div>
          ) : (
            <div key={i} className="flex flex-col gap-2">
              <div className="flex flex-col gap-1 text-[15px] leading-relaxed" dangerouslySetInnerHTML={{ __html: render(t.content) }} />
              {!!t.tools?.length && (
                <div className="flex items-center gap-1.5 text-xs text-muted">
                  <Database aria-hidden className="size-3.5" />Looked at {[...new Set(t.tools)].join(", ")}
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="flex flex-col gap-2" aria-label="Reading your transactions">
              <span className="text-sm text-muted">Reading your transactions</span>
              <span className="h-3 w-3/4 animate-pulse rounded bg-panel-2" />
              <span className="h-3 w-1/2 animate-pulse rounded bg-panel-2" />
            </div>
          )}
          <div ref={bottom} />
        </div>
      </div>
      <form className="border-t border-line bg-panel p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="mx-auto flex max-w-[72ch] items-end gap-2 rounded-xl border border-line bg-panel px-3 py-2 transition-colors duration-150 focus-within:border-accent">
          <label htmlFor="ask" className="sr-only">Your question</label>
          <textarea id="ask" rows={1} value={input} onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
                    placeholder="Ask about spending, savings or a paycheck"
                    className="max-h-40 min-h-[2.25rem] flex-1 resize-none bg-transparent py-1.5 text-[15px] placeholder:text-muted focus:outline-none" />
          <button disabled={busy || !input.trim()} aria-label="Send question"
                  className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink transition-[filter,opacity] duration-150 hover:brightness-110 disabled:opacity-40">
            <ArrowUp aria-hidden className="size-[18px]" />
          </button>
        </div>
        <p className="mx-auto mt-1.5 max-w-[72ch] px-1 text-xs text-muted">Enter to send, Shift+Enter for a new line.</p>
      </form>
    </div>
  );
}
