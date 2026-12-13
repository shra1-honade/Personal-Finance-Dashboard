import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getSavingsTarget, setSavingsTarget } from "@/finance/settings";

export const dynamic = "force-dynamic";

async function save(form: FormData) {
  "use server";
  const pct = Number(form.get("target"));
  if (!Number.isFinite(pct) || pct < 0 || pct > 99) return;
  setSavingsTarget(getDb(), pct / 100);
  revalidatePath("/");
  redirect("/");
}

export default function SettingsPage() {
  const target = Math.round(getSavingsTarget(getDb()) * 100);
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
    </div>
  );
}
