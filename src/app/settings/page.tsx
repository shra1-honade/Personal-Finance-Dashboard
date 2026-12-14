import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getSavingsTarget, setSavingsTarget } from "@/finance/settings";
import { listRules, deleteRule } from "@/finance/rules";
import { CATEGORY_SEED } from "@/db/categories";
import { ListFilter, Trash2 } from "lucide-react";
import { Empty, PageHeader, Panel, btn, field } from "@/components/ui";

export const dynamic = "force-dynamic";

async function save(form: FormData) {
  "use server";
  const pct = Number(form.get("target"));
  if (!Number.isFinite(pct) || pct < 0 || pct > 99) return;
  setSavingsTarget(getDb(), pct / 100);
  revalidatePath("/");
  redirect("/");
}

async function removeRule(form: FormData) {
  "use server";
  deleteRule(getDb(), Number(form.get("id")));
  revalidatePath("/", "layout");
}

const CATEGORY_NAME = Object.fromEntries(CATEGORY_SEED.map((c) => [c.slug, c.name]));

export default function SettingsPage() {
  const target = Math.round(getSavingsTarget(getDb()) * 100);
  const rules = listRules(getDb());
  return (
    <div className="flex max-w-[720px] flex-col gap-6">
      <PageHeader title="Settings" />

      <Panel title="Savings target">
        <form action={save} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="target" className="text-sm font-medium">Save this much of every paycheck</label>
            <div className="flex items-center gap-2">
              <div className="relative">
                <input id="target" name="target" type="number" min={0} max={99} step={1} defaultValue={target} required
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
      </Panel>

      <Panel title="Category rules" aside={rules.length ? `${rules.length} ${rules.length === 1 ? "rule" : "rules"}` : undefined}>
        <p className="mb-3 max-w-[60ch] text-[13px] text-muted">
          A rule recategorizes every past and future charge from a merchant. Create one on the Transactions page by
          changing a category and choosing &ldquo;Every &hellip; charge&rdquo;. Categories you set by hand always win.
          Deleting a rule puts back the bank&apos;s category.
        </p>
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
                  <button className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-muted transition-colors duration-150 hover:bg-bad-soft hover:text-bad"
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
