import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getSavingsTarget, setSavingsTarget } from "@/finance/settings";
import { listRules, deleteRule } from "@/finance/rules";
import { CATEGORY_SEED } from "@/db/categories";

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
    <div className="flex max-w-lg flex-col gap-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <form action={save} className="flex flex-col gap-3 rounded-xl bg-[var(--surface-1)] p-5 shadow-sm">
        <label htmlFor="target" className="text-sm font-medium">Savings target per paycheck</label>
        <div className="flex items-center gap-2">
          <input id="target" name="target" type="number" min={0} max={99} step={1} defaultValue={target}
                 className="w-24 rounded-md border border-[var(--grid)] bg-transparent px-3 py-2 text-sm tabular-nums" />
          <span className="text-sm">% of take-home pay</span>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          You can spend up to {100 - target}% of each paycheck and still hit it. Card payments and transfers
          to savings don&apos;t count as spending.
        </p>
        <button className="self-start rounded-md bg-[var(--series-1)] px-4 py-2 text-sm font-medium text-white">Save</button>
      </form>

      <section className="flex flex-col gap-2 rounded-xl bg-[var(--surface-1)] p-5 shadow-sm">
        <h2 className="text-sm font-medium">Category rules</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Created from the Transactions page with “All from …”. Each applies to past and future
          transactions unless you set a category by hand. Deleting a rule restores the bank&apos;s category.
        </p>
        {rules.length === 0 ? <p className="text-sm text-[var(--text-secondary)]">No rules yet.</p> : (
          <ul className="divide-y divide-[var(--grid)] text-sm">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-1.5">
                <span>contains “{r.pattern}” → <strong>{CATEGORY_NAME[r.category] ?? r.category}</strong></span>
                <form action={removeRule}><input type="hidden" name="id" value={r.id} />
                  <button className="text-xs underline">Delete</button></form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
