import Link from "next/link";
import { asc } from "drizzle-orm";
import { Landmark } from "lucide-react";
import { getDb } from "@/db/client";
import { dashboardWidgets, items } from "@/db/schema";
import { DEFAULT_LAYOUT, WIDGETS } from "@/widgets/registry";
import { Empty, Notice, PageHeader, Panel, btn } from "@/components/ui";

export const dynamic = "force-dynamic";

/** "Chase", "Chase and Amex", "Chase, SoFi and Amex". */
function listNames(names: string[]) {
  const u = [...new Set(names)];
  return u.length <= 1 ? (u[0] ?? "") : `${u.slice(0, -1).join(", ")} and ${u.at(-1)}`;
}

function syncedAgo(iso: string | null, now: Date) {
  if (!iso) return "not synced yet";
  const mins = Math.round((now.getTime() - Date.parse(iso)) / 60_000);
  if (mins < 2) return "synced just now";
  if (mins < 60) return `synced ${mins} minutes ago`;
  if (mins < 48 * 60) { const h = Math.round(mins / 60); return `synced ${h} ${h === 1 ? "hour" : "hours"} ago`; }
  return `synced ${Math.round(mins / 1440)} days ago`;
}

export default async function Overview() {
  const db = getDb();
  const now = new Date();
  const saved = db.select().from(dashboardWidgets).orderBy(asc(dashboardWidgets.position)).all();
  const layout = saved.length ? saved : DEFAULT_LAYOUT;
  const connections = db.select().from(items).all();
  const lastSync = connections.map((c) => c.lastSyncedAt).filter(Boolean).sort().at(-1) ?? null;

  const widgets = await Promise.all(layout.map(async (entry, i) => {
    const def = WIDGETS[entry.type];
    if (!def) return null;
    const config = { ...def.defaultConfig, ...entry.config };
    return { key: `${entry.type}-${i}`, def, config, data: await def.load({ db, now }, config) };
  }));

  const today = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Overview"
        lede={connections.length
          ? <>{today}. {listNames(connections.map((c) => c.institutionName))}, {syncedAgo(lastSync, now)}.</>
          : today}
      />

      {connections.length === 0 && (
        <Panel>
          <Empty icon={Landmark} title="Add your accounts to get started">
            Import a CSV from Chase, SoFi, Capital One or Amex, or connect a bank with Plaid from the sidebar.
            To look around first, run <code className="rounded bg-panel-2 px-1">npm run seed</code> for demo data.
            <div className="mt-3"><Link href="/import" className={btn.primary}>Import a CSV</Link></div>
          </Empty>
        </Panel>
      )}
      {connections.filter((c) => c.status !== "ok").map((c) => (
        <Notice key={c.id} tone={c.status === "login_required" ? "warn" : "bad"}>
          <strong className="font-semibold">{c.institutionName}</strong>{" "}
          {c.status === "login_required" ? "needs you to sign in again before it can sync." : "failed to sync. Try Sync accounts in the sidebar."}
        </Notice>
      ))}

      {connections.length > 0 && bands(widgets.filter((w) => w !== null)).map((band, i) =>
        band.kind === "full" ? (
          <WidgetPanel key={i} w={band.w} />
        ) : (
          // Wide widgets stack on the left, narrow ones on the right, so neither column stretches the other.
          <div key={i} className="grid items-start gap-6 xl:grid-cols-3">
            <div className="flex flex-col gap-6 xl:col-span-2">{band.wide.map((w) => <WidgetPanel key={w.key} w={w} />)}</div>
            <div className="flex flex-col gap-6">{band.narrow.map((w) => <WidgetPanel key={w.key} w={w} />)}</div>
          </div>
        ))}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loaded = { key: string; def: (typeof WIDGETS)[string]; config: any; data: unknown };
type Band = { kind: "full"; w: Loaded } | { kind: "split"; wide: Loaded[]; narrow: Loaded[] };

/** Full-width widgets get their own row; runs of md/sm widgets share a two-column band. */
function bands(ws: Loaded[]): Band[] {
  const out: Band[] = [];
  for (const w of ws) {
    if (w.def.size === "lg") { out.push({ kind: "full", w }); continue; }
    let last = out.at(-1);
    if (!last || last.kind !== "split") out.push(last = { kind: "split", wide: [], narrow: [] });
    (w.def.size === "md" ? last.wide : last.narrow).push(w);
  }
  return out;
}

function WidgetPanel({ w }: { w: Loaded }) {
  return (
    <Panel title={w.def.title}>
      <w.def.Component data={w.data} config={w.config} />
    </Panel>
  );
}
