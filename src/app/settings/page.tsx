import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getSavingsTarget, setSavingsTarget } from "@/finance/settings";
import { checkTarget } from "@/finance/target";
import { listRules, deleteRule, upsertRule } from "@/finance/rules";
import { CATEGORY_SEED } from "@/db/categories";
import { ListFilter, Trash2 } from "lucide-react";
import { Empty, Notice, PageHeader, Panel, btn, field } from "@/components/ui";

export const dynamic = "force-dynamic";

async function save(form: FormData) {
  "use server";
  const pct = Number(form.get("target"));
  if (!Number.isFinite(pct) || pct < 0 || pct > 99) return;
  setSavingsTarget(getDb(), pct / 100);
  revalidatePath("/", "layout");
  redirect(`/settings?saved=${Math.round(pct)}`);
}

async function removeRule(form: FormData) {
  "use server";
  const removed = deleteRule(getDb(), Number(form.get("id")));
  revalidatePath("/", "layout");
  if (removed) {
    const q = new URLSearchParams({ undo: removed.pattern, cat: removed.category, n: String(removed.restored) });
    redirect(`/settings?${q}#rules`);
  }
}

async function undoRemove(form: FormData) {
  "use server";
  const pattern = String(form.get("pattern") ?? "");
  const category = String(form.get("category") ?? "");
  if (pattern && category) upsertRule(getDb(), pattern, category);
  revalidatePath("/", "layout");
  redirect(`/settings?restored=${encodeURIComponent(pattern)}#rules`);
}

const CATEGORY_NAME = Object.fromEntries(CATEGORY_SEED.map((c) => [c.slug, c.name]));
const pctOf = (x: number) => Math.round(x * 100);

type Params = { saved?: string; undo?: string; cat?: string; n?: string; restored?: string };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const db = getDb();
  const target = pctOf(getSavingsTarget(db));
  const check = checkTarget(db, new Date());
  const rules = listRules(db);
  const suggested = check ? pctOf(check.suggested) : null;

  return (
    <div className="flex max-w-[720px] flex-col gap-6">
      <PageHeader title="Settings" />

      <Panel title="Savings target" id="target">
        <div className="flex flex-col gap-4">
          {p.saved && <Notice tone="good">Target saved: {p.saved}% of every paycheck. The overview now grades against it.</Notice>}
          <form action={save} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="target-input" className="text-sm font-medium">Save this much of every paycheck</label>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <input id="target-input" name="target" type="number" min={0} max={99} step={1} defaultValue={target} required
                         aria-describedby="target-help" className={`${field} num w-24 pr-7 text-right`} />
                  <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">%</span>
                </div>
                <span className="text-sm text-muted">of take-home pay</span>
              </div>
              <p id="target-help" className="max-w-[60ch] text-[13px] text-muted">
                At {target}%, you can spend up to {100 - target}% of each paycheck. Card payments and transfers to savings
                don&apos;t count as spending.
              </p>
            </div>
            <button className={`${btn.primary} self-start`}>Save target</button>
          </form>

          {check && (
            <div className={`flex flex-col gap-3 rounded-lg px-4 py-3 text-sm ${check.reachable ? "bg-panel-2" : "bg-warn-soft"}`}>
              <p className="max-w-[62ch]">
                Recurring bills take about <strong className="num font-semibold">{pctOf(check.fixedShare)}%</strong> of a typical paycheck,
                so the most you could save is <strong className="num font-semibold">{pctOf(check.maxTarget)}%</strong>.{" "}
                {check.reachable
                  ? <>Your {target}% target fits, with {pctOf(check.maxTarget) - target}% of pay to spare for everyday spending.</>
                  : <>{target}% can&apos;t be reached until a bill drops or income rises.</>}
              </p>
              {!check.reachable && suggested !== null && suggested > 0 && (
                <form action={save} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <input type="hidden" name="target" value={suggested} />
                  <button className={btn.primary}>Use {suggested}%</button>
                  <span className="text-[13px] text-muted">Leaves {pctOf(check.maxTarget) - suggested}% of pay for groceries, gas and everything else.</span>
                </form>
              )}
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Category rules" id="rules" aside={rules.length ? `${rules.length} ${rules.length === 1 ? "rule" : "rules"}` : undefined}>
        <p className="mb-3 max-w-[60ch] text-[13px] text-muted">
          A rule recategorizes every past and future charge from a merchant. Create one on the Transactions page by
          changing a category and choosing &ldquo;Every &hellip; charge&rdquo;. Categories you set by hand always win.
          Deleting a rule puts back the bank&apos;s category.
        </p>
        {p.undo && p.cat && (
          <div className="mb-3">
            <Notice tone="info" action={
              <form action={undoRemove}>
                <input type="hidden" name="pattern" value={p.undo} />
                <input type="hidden" name="category" value={p.cat} />
                <button className={btn.secondary}>Undo</button>
              </form>
            }>
              Deleted the rule for &ldquo;{p.undo}&rdquo;. {Number(p.n ?? 0)} {Number(p.n) === 1 ? "transaction is" : "transactions are"} back on the bank&apos;s category.
            </Notice>
          </div>
        )}
        {p.restored && <div className="mb-3"><Notice tone="good">Rule for &ldquo;{p.restored}&rdquo; restored.</Notice></div>}
        {rules.length === 0 ? (
          <Empty icon={ListFilter} title="No rules yet" />
        ) : (
          <ul className="flex flex-col text-sm">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 border-t border-grid py-2.5">
                <span>
                  Merchant contains <strong className="font-medium">&ldquo;{r.pattern}&rdquo;</strong>
                  <span className="text-muted">, set to </span>
                  <strong className="font-medium">{CATEGORY_NAME[r.category] ?? r.category}</strong>
                </span>
                <form action={removeRule}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-muted transition-colors duration-150 hover:bg-bad-soft hover:text-bad sm:min-h-0"
                          aria-label={`Delete rule for ${r.pattern}`}>
                    <Trash2 aria-hidden className="size-3.5" />Delete
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
