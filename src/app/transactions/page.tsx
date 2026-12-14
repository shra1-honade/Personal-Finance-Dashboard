import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { EFFECTIVE_CATEGORY, EFFECTIVE_DETAILED } from "@/db/sql";
import { formatCents } from "@/lib/money";
import { prettyDetailed } from "@/finance/spending";
import { CategorySelect } from "@/components/category-select";
import { Search, SearchX } from "lucide-react";
import { Empty, PageHeader, btn, field, fieldLabel } from "@/components/ui";
import { SearchShortcut } from "@/components/search-shortcut";

export const dynamic = "force-dynamic";
const PAGE = 300;
const MAX = 5000;

type Params = { q?: string; category?: string; account?: string; from?: string; to?: string; kind?: string; limit?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const LIMIT = Math.min(MAX, Math.max(PAGE, Math.floor(Number(p.limit) || PAGE)));
  const db = getDb();
  const where: SQL[] = [sql`1 = 1`];
  if (p.q) where.push(sql`(t.merchant LIKE ${`%${p.q}%`} OR t.description LIKE ${`%${p.q}%`})`);
  if (p.category) where.push(sql`(${EFFECTIVE_CATEGORY} = ${p.category} OR ${EFFECTIVE_DETAILED} = ${p.category})`);
  if (p.account) where.push(sql`a.id = ${Number(p.account)}`);
  if (p.from) where.push(sql`t.date >= ${p.from}`);
  if (p.to) where.push(sql`t.date <= ${p.to}`);
  if (p.kind) where.push(sql`c.kind = ${p.kind}`);
  const filter = sql.join(where, sql` AND `);

  const rows = db.all<{
    id: number; date: string; description: string; merchant: string | null; amount_cents: number;
    slug: string; kind: string; detailed: string; account: string; pending: number; override_source: string | null;
  }>(sql`
    SELECT t.id, t.date, t.description, t.merchant, t.amount_cents, t.pending, t.override_source,
           c.slug, c.kind, ${EFFECTIVE_DETAILED} AS detailed, a.name AS account
    FROM transactions t JOIN categories c ON c.slug = ${EFFECTIVE_CATEGORY} JOIN accounts a ON a.id = t.account_id
    WHERE ${filter} ORDER BY t.date DESC, t.id DESC LIMIT ${LIMIT}`);
  const totals = db.get<{ n: number; inflow: number | null; outflow: number | null }>(sql`
    SELECT COUNT(*) AS n,
           SUM(CASE WHEN c.kind != 'transfer' AND t.amount_cents > 0 THEN t.amount_cents END) AS inflow,
           -SUM(CASE WHEN c.kind != 'transfer' AND t.amount_cents < 0 THEN t.amount_cents END) AS outflow
    FROM transactions t JOIN categories c ON c.slug = ${EFFECTIVE_CATEGORY} JOIN accounts a ON a.id = t.account_id
    WHERE ${filter}`)!;
  const categories = db.all<{ slug: string; name: string; kind: string }>(sql`SELECT slug, name, kind FROM categories ORDER BY kind, name`);
  const accounts = db.all<{ id: number; name: string }>(sql`SELECT id, name FROM accounts ORDER BY name`);
  const active = Object.entries(p).some(([k, v]) => k !== "limit" && Boolean(v));
  const more = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]);
  more.set("limit", String(Math.min(MAX, LIMIT + PAGE)));
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const weekday = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transactions" lede="Every charge, deposit and transfer across your accounts. Change a category here and every total updates." />

      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-panel p-4" role="search">
        <label className={`${fieldLabel} min-w-[14rem] flex-1`}>Search
          <span className="relative block">
            <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input id="q" name="q" defaultValue={p.q} placeholder="Merchant or description (press /)" aria-keyshortcuts="/" className={`${field} w-full pl-8`} />
          </span>
        </label>
        <label className={fieldLabel}>Category
          <select name="category" defaultValue={p.category ?? ""} className={field}>
            <option value="">All categories</option>
            {p.category && !categories.some((c) => c.slug === p.category) && <option value={p.category}>{prettyDetailed(p.category, p.category.split("_")[0])}</option>}
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label className={fieldLabel}>Account
          <select name="account" defaultValue={p.account ?? ""} className={field}>
            <option value="">All accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label className={fieldLabel}>Type
          <select name="kind" defaultValue={p.kind ?? ""} className={field}>
            <option value="">Any type</option><option value="expense">Spending</option>
            <option value="income">Income</option><option value="transfer">Transfers</option>
          </select>
        </label>
        <label className={fieldLabel}>From<input type="date" name="from" defaultValue={p.from} className={field} /></label>
        <label className={fieldLabel}>To<input type="date" name="to" defaultValue={p.to} className={field} /></label>
        <div className="flex gap-2">
          <button className={btn.primary}>Apply filters</button>
          {active && <Link href="/transactions" className={btn.secondary}>Clear</Link>}
        </div>
      </form>

      <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel">
        <div className="num flex flex-wrap items-baseline gap-x-8 gap-y-1 border-b border-line px-5 py-3.5 text-sm">
          <span><strong className="font-semibold">{totals.n.toLocaleString("en-US")}</strong> <span className="text-muted">transactions{totals.n > LIMIT ? `, newest ${LIMIT.toLocaleString("en-US")} shown` : ""}</span></span>
          <span><span className="text-muted">Spent</span> <strong className="font-semibold">{formatCents(totals.outflow ?? 0)}</strong></span>
          <span><span className="text-muted">Came in</span> <strong className="font-semibold">{formatCents(totals.inflow ?? 0)}</strong></span>
          <span className="text-[13px] text-muted sm:ml-auto">Transfers aren&apos;t counted in totals</span>
        </div>
        {rows.length === 0 ? (
          <div className="p-5">
            <Empty icon={SearchX} title="No transactions match these filters">
              Try a shorter search or a wider date range. <Link href="/transactions" className="font-medium text-accent hover:underline">Clear all filters</Link>
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Transactions table">
            <table className="num w-full min-w-[760px] text-sm">
              <thead className="sticky top-0 bg-panel-2 text-left text-[13px] text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-3 py-2.5 font-medium">Merchant</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Account</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const merchant = r.merchant ?? r.description;
                  const inflow = r.amount_cents > 0;
                  return (
                    <tr key={r.id} className="border-t border-grid align-top transition-colors duration-150 hover:bg-panel-2/60">
                      <td className="whitespace-nowrap px-5 py-2.5">
                        <div>{day(r.date)}</div>
                        <div className="text-xs text-muted">{weekday(r.date)}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/transactions?q=${encodeURIComponent(merchant)}`} className="font-medium hover:underline">{merchant}</Link>
                          {r.pending ? <span className="rounded bg-panel-2 px-1.5 py-px text-[11px] font-medium text-muted">Pending</span> : null}
                        </div>
                        {r.detailed !== r.slug && <div className="text-xs text-muted">{prettyDetailed(r.detailed, r.slug)}</div>}
                      </td>
                      <td className="px-3 py-2">
                        <CategorySelect id={r.id} current={r.slug} merchant={merchant} options={categories} overridden={!!r.override_source} />
                        {r.override_source?.startsWith("rule:") && <div className="mt-0.5 text-xs text-muted">Set by rule &ldquo;{r.override_source.slice(5)}&rdquo;</div>}
                      </td>
                      <td className="px-3 py-2.5 text-muted">{r.account}</td>
                      <td className={`whitespace-nowrap px-5 py-2.5 text-right font-medium ${inflow ? "text-good" : ""}`}>
                        {inflow ? "+" : ""}{formatCents(r.amount_cents)}
                        {r.kind === "transfer" && <div className="text-xs font-normal text-muted">Transfer</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {totals.n > LIMIT && LIMIT < MAX && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
            <span className="text-muted">Showing the newest {LIMIT.toLocaleString("en-US")} of {totals.n.toLocaleString("en-US")}.</span>
            <Link href={`/transactions?${more}`} scroll={false} className={btn.secondary}>
              Show {Math.min(PAGE, totals.n - LIMIT).toLocaleString("en-US")} more
            </Link>
          </div>
        )}
      </div>
      <SearchShortcut target="q" />
    </div>
  );
}
