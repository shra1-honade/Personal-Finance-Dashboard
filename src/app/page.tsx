import { asc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { dashboardWidgets, items } from "@/db/schema";
import { DEFAULT_LAYOUT, WIDGETS } from "@/widgets/registry";
import { ConnectBank } from "@/components/connect-bank";
import { SyncButton } from "@/components/sync-button";

export const dynamic = "force-dynamic";

const SPAN = { sm: "lg:col-span-1", md: "lg:col-span-1", lg: "lg:col-span-2" } as const;

export default async function Dashboard() {
  const db = getDb();
  const now = new Date();
  const saved = db.select().from(dashboardWidgets).orderBy(asc(dashboardWidgets.position)).all();
  const layout = saved.length ? saved : DEFAULT_LAYOUT;
  const connections = db.select().from(items).all();

  const widgets = await Promise.all(layout.map(async (entry, i) => {
    const def = WIDGETS[entry.type];
    if (!def) return null;
    const config = { ...def.defaultConfig, ...entry.config };
    return { key: `${entry.type}-${i}`, def, config, data: await def.load({ db, now }, config) };
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <div className="flex gap-2"><SyncButton /><ConnectBank /></div>
      </div>

      {connections.length === 0 && (
        <p className="rounded-lg border border-dashed border-[var(--grid)] p-6 text-sm text-[var(--text-secondary)]">
          No accounts yet. <a href="/import" className="underline">Import a CSV</a> from your bank, connect one with Plaid, or run <code>npm run seed</code> for demo data.
        </p>
      )}
      {connections.filter((c) => c.status !== "ok").map((c) => (
        <p key={c.id} role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          ⚠ {c.institutionName}: {c.status === "login_required" ? "needs you to log in again" : "last sync failed"}.
        </p>
      ))}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {widgets.map((w) => w && (
          <section key={w.key} className={`rounded-xl bg-[var(--surface-1)] p-5 shadow-sm ${SPAN[w.def.size as keyof typeof SPAN]}`}>
            <h2 className="mb-3 text-sm font-medium text-[var(--text-secondary)]">{w.def.title}</h2>
            <w.def.Component data={w.data} config={w.config} />
          </section>
        ))}
      </div>
    </div>
  );
}
