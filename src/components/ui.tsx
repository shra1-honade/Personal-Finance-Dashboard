import type { ReactNode } from "react";
import { CircleCheck, Info, OctagonAlert, TriangleAlert, type LucideIcon } from "lucide-react";

/** One control vocabulary for every screen. */
export const btn = {
  primary:
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-accent sm:min-h-0 px-3.5 py-2 text-sm font-medium text-accent-ink transition-[filter,opacity] duration-150 hover:brightness-110 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-50",
  secondary:
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-line sm:min-h-0 bg-panel px-3.5 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-panel-2 disabled:cursor-not-allowed disabled:opacity-50",
  quiet:
    "inline-flex items-center gap-1 rounded text-sm font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50",
};
/** The one inline-link style: accent, medium weight, underline on hover. Used for every text link. */
export const link = "font-medium text-accent underline-offset-4 hover:underline";
/** A text link or text button that stands alone in a footer row: same look, 44px tap target on phones. */
/** A link whose text is data (a merchant name): ink, underline on hover. */
export const dataLink = "font-medium text-ink underline-offset-4 hover:underline";
export const linkAction = `${link} inline-flex min-h-11 items-center gap-1.5 sm:min-h-8`;
export const field =
  "h-11 sm:h-[38px] rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-muted transition-colors duration-150 hover:border-muted/60 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-[var(--focus)]";
export const fieldLabel = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

export function PageHeader({ title, lede, actions }: { title: string; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-[68ch]">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em]">{title}</h1>
        {lede && <p className="mt-1.5 text-muted">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, aside, children, className = "", id }: {
  title?: string; aside?: ReactNode; children: ReactNode; className?: string; id?: string;
}) {
  return (
    <section id={id} className={`rounded-xl border border-line bg-panel ${className}`}>
      {title && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-4">
          <h2 className="text-base font-semibold tracking-[-0.005em]">{title}</h2>
          {aside && <div className="text-[13px] text-muted">{aside}</div>}
        </div>
      )}
      <div className="p-5 pt-3">{children}</div>
    </section>
  );
}

export type Tone = "good" | "warn" | "bad" | "info";
export const TONE: Record<Tone, { Icon: LucideIcon; text: string; soft: string; word: string }> = {
  good: { Icon: CircleCheck, text: "text-good", soft: "bg-accent-soft", word: "Good" },
  warn: { Icon: TriangleAlert, text: "text-warn", soft: "bg-warn-soft", word: "Watch" },
  bad: { Icon: OctagonAlert, text: "text-bad", soft: "bg-bad-soft", word: "Needs attention" },
  info: { Icon: Info, text: "text-series-1", soft: "bg-panel-2", word: "FYI" },
};

/** Status as icon + word; color only reinforces it. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  const { Icon, text } = TONE[tone];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon aria-hidden className={`size-4 shrink-0 ${text}`} strokeWidth={2} />
      <span>{children}</span>
    </span>
  );
}

/** Inline banner for alerts and confirmations. */
export function Notice({ tone, children, action }: { tone: Tone; children: ReactNode; action?: ReactNode }) {
  const { Icon, text, soft } = TONE[tone];
  return (
    <div role={tone === "bad" || tone === "warn" ? "alert" : "status"}
         className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line px-4 py-3 text-sm ${soft}`}>
      <Icon aria-hidden className={`size-[18px] shrink-0 ${text}`} />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-2">
      <Icon aria-hidden className="size-5 text-muted" />
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-[60ch] text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Plain-language definitions, disclosed on demand instead of footnotes scattered under each number. */
export function Definitions({ summary = "How these numbers work", items }: { summary?: string; items: { term: string; text: ReactNode }[] }) {
  return (
    <details className="group text-[13px]">
      <summary className={`${linkAction} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <Info aria-hidden className="size-4" />{summary}
      </summary>
      <dl className="mt-2 grid max-w-[80ch] gap-x-6 gap-y-2 rounded-lg bg-panel-2 px-4 py-3 sm:grid-cols-[max-content_1fr]">
        {items.map((d) => (
          <div key={d.term} className="contents">
            <dt className="font-medium">{d.term}</dt>
            <dd className="text-muted">{d.text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
