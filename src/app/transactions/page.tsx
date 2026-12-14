import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { EFFECTIVE_CATEGORY, EFFECTIVE_DETAILED } from "@/db/sql";
import { formatCents } from "@/lib/money";
import { prettyDetailed } from "@/finance/spending";
import { CategorySelect } from "@/components/category-select";

export const dynamic = "force-dynamic";
const LIMIT = 300;

type Params = { q?: string; category?: string; account?: string; from?: string; to?: string; kind?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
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
  const active = Object.values(p).some(Boolean);
  const input = "rounded-md border border-[var(--grid)] bg-transparent px-2 py-1.5 text-sm";

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Transactions</h1>
      <form className="flex flex-wrap items-end gap-2 rounded-xl bg-[var(--surface-1)] p-3 shadow-sm">
        <input name="q" defaultValue={p.q} placeholder="Search merchant…" className={`${input} w-48`} aria-label="Search" />
        <select name="category" defaultValue={p.category ?? ""} className={input} aria-label="Category">
          <option value="">All categories</option>
          {p.category && !categories.some((c) => c.slug === p.category) && <option value={p.category}>{p.category}</option>}
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select name="account" defaultValue={p.account ?? ""} className={input} aria-label="Account">
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select name="kind" defaultValue={p.kind ?? ""} className={input} aria-label="Type">
          <option value="">Any type</option><option value="expense">Spending</option>
          <option value="income">Income</option><option value="transfer">Transfers</option>
        </select>
        <label className="text-xs text-[var(--text-secondary)]">From<input type="date" name="from" defaultValue={p.from} className={`${input} ml-1`} /></label>
        <label className="text-xs text-[var(--text-secondary)]">To<input type="date" name="to" defaultValue={p.to} className={`${input} ml-1`} /></label>
        <button className="rounded-md bg-[var(--series-1)] px-3 py-1.5 text-sm text-white">Filter</button>
        {active && <Link href="/transactions" className="px-2 py-1.5 text-sm underline">Clear</Link>}
      </form>

      <div className="flex flex-wrap gap-6 text-sm">
        <span>{totals.n} transactions{totals.n > LIMIT ? ` (showing ${LIMIT})` : ""}</span>
        <span>Spent <strong className="tabular-nums">{formatCents(totals.outflow ?? 0)}</strong></span>
        <span>Came in <strong className="tabular-nums">{formatCents(totals.inflow ?? 0)}</strong></span>
        <span className="text-[var(--text-secondary)]">Transfers excluded from totals</span>
      </div>

      <div className="overflow-x-auto rounded-xl bg-[var(--surface-1)] shadow-sm">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-[var(--text-secondary)]">
            <tr>{["Date", "Description", "Category", "Account", "Amount"].map((h) => (
              <th key={h} className={`px-4 py-3 font-medium ${h === "Amount" ? "text-right" : ""}`}>{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const merchant = r.merchant ?? r.description;
              return (
                <tr key={r.id} className="border-t border-[var(--grid)] align-top">
                  <td className="whitespace-nowrap px-4 py-2 tabular-nums text-[var(--text-secondary)]">{r.date}</td>
                  <td className="px-4 py-2">
                    <Link href={`/transactions?q=${encodeURIComponent(merchant)}`} className="hover:underline">{merchant}</Link>
                    {r.pending ? <span className="ml-2 text-xs text-[var(--text-secondary)]">pending</span> : null}
                    {r.detailed !== r.slug && <div className="text-xs text-[var(--text-secondary)]">{prettyDetailed(r.detailed, r.slug)}</div>}
                  </td>
                  <td className="px-4 py-1.5">
                    <CategorySelect id={r.id} current={r.slug} merchant={merchant} options={categories} overridden={!!r.override_source} />
                    {r.override_source?.startsWith("rule:") && <div className="text-xs text-[var(--text-secondary)]">by rule “{r.override_source.slice(5)}”</div>}
                  </td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{r.account}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
                    {r.amount_cents > 0 ? "+" : ""}{formatCents(r.amount_cents)}
                    {r.kind === "transfer" && <div className="text-xs text-[var(--text-secondary)]">transfer</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-sm text-[var(--text-secondary)]">No transactions match.</p>}
      </div>
    </div>
  );
}
