import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { formatCents } from "@/lib/money";

export const dynamic = "force-dynamic";

export default function TransactionsPage() {
  const rows = getDb().all<{
    id: number; date: string; description: string; merchant: string | null;
    amount_cents: number; category: string; kind: string; account: string; pending: number;
  }>(sql`
    SELECT t.id, t.date, t.description, t.merchant, t.amount_cents, t.pending,
           c.name AS category, c.kind, a.name AS account
    FROM transactions t
    JOIN categories c ON c.slug = COALESCE(t.category_override, t.category)
    JOIN accounts a ON a.id = t.account_id
    ORDER BY t.date DESC, t.id DESC LIMIT 200`);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Transactions</h1>
      <div className="overflow-x-auto rounded-xl bg-[var(--surface-1)] shadow-sm">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-[var(--text-secondary)]">
            <tr>{["Date", "Description", "Category", "Account", "Amount"].map((h) => (
              <th key={h} className={`px-4 py-3 font-medium ${h === "Amount" ? "text-right" : ""}`}>{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-[var(--grid)]">
                <td className="whitespace-nowrap px-4 py-2 tabular-nums text-[var(--text-secondary)]">{r.date}</td>
                <td className="px-4 py-2">{r.merchant ?? r.description}{r.pending ? <span className="ml-2 text-xs text-[var(--text-secondary)]">pending</span> : null}</td>
                <td className="px-4 py-2 text-[var(--text-secondary)]">{r.category}{r.kind === "transfer" ? " ↔" : ""}</td>
                <td className="px-4 py-2 text-[var(--text-secondary)]">{r.account}</td>
                <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
                  {r.amount_cents > 0 ? "+" : ""}{formatCents(r.amount_cents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-sm text-[var(--text-secondary)]">No transactions yet.</p>}
      </div>
    </div>
  );
}
