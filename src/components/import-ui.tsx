"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatCents } from "@/lib/money";

type AccountType = "checking" | "savings" | "credit";
interface Preview {
  guess: { institution: string; accountType: AccountType } | null; flipped: boolean; header: string[];
  count: number; skippedCount: number; skipped: { line: number; reason: string }[];
  dateRange: { from: string; to: string } | null; latestBalanceCents: number | null;
  spendingCents: number; movementCount: number; otherCount: number;
  sample: { date: string; description: string; merchant: string | null; category: string; detailed: string; amountCents: number }[];
}
const INSTITUTIONS = ["Chase", "SoFi", "Capital One", "Amex", "Other"];
const pretty = (s: string) => s.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function ImportUI({ existing, hasDemo }: { existing: { name: string; institution: string; subtype: string | null }[]; hasDemo: boolean }) {
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [institution, setInstitution] = useState("Chase");
  const [accountName, setAccountName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("checking");
  const [flip, setFlip] = useState<boolean | undefined>(undefined);
  const [balance, setBalance] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoGone, setDemoGone] = useState(!hasDemo);

  const body = () => ({ text: file!.text, institution, accountName: accountName || `${institution} ${accountType === "credit" ? "Card" : pretty(accountType)}`,
    accountType, flip, currentBalance: balance.trim() === "" ? null : Number(balance.replace(/[$,]/g, "")) });

  async function onFile(f: File) {
    const text = await f.text();
    setFile({ name: f.name, text }); setResult(null); setFlip(undefined); setBalance("");
    // Use the header to prefill institution/type.
    const res = await fetch("/api/import/preview", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, institution: "Chase", accountName: "x", accountType: "checking" }) });
    const p = await res.json();
    if (p.guess) { setInstitution(p.guess.institution); setAccountType(p.guess.accountType); setAccountName(""); }
  }

  useEffect(() => {
    if (!file) return;
    const t = setTimeout(async () => {
      setError(null);
      const res = await fetch("/api/import/preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body()) });
      const data = await res.json();
      if (!res.ok) { setPreview(null); setError(data.error); } else setPreview(data);
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, institution, accountName, accountType, flip, balance]);

  async function commit() {
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/import/commit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body()) });
      const r = await res.json();
      if (!res.ok) return setError(r.error);
      setResult(`Imported into ${r.account}: ${r.added} new, ${r.updated} already there${r.skipped ? `, ${r.skipped} skipped` : ""}.` +
        (r.balanceKnown ? "" : " No balance given, so net worth for this account shows $0 until you re-import with one."));
      setFile(null); setPreview(null);
    } finally { setBusy(false); }
  }

  const input = "rounded-md border border-[var(--grid)] bg-transparent px-2 py-1.5 text-sm";
  const defaultName = `${institution} ${accountType === "credit" ? "Card" : pretty(accountType)}`;

  return (
    <div className="flex flex-col gap-4">
      {!demoGone && (
        <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--grid)] p-3 text-sm">
          <span>Demo data is loaded. Remove it once you&apos;ve imported your own.</span>
          <button className="rounded-md border border-[var(--grid)] px-3 py-1" onClick={async () => {
            if (!confirm("Remove all demo accounts and transactions?")) return;
            await fetch("/api/import/commit", { method: "DELETE" }); setDemoGone(true);
          }}>Remove demo data</button>
        </div>
      )}

      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-[var(--grid)] bg-[var(--surface-1)] p-8 text-sm hover:border-[var(--series-1)]"
             onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}>
        <span className="font-medium">{file ? file.name : "Choose or drop a CSV file"}</span>
        <span className="text-xs text-[var(--text-secondary)]">One account per file</span>
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; /* allow re-picking the same file */ }} />
      </label>

      {file && (
        <div className="grid gap-3 rounded-xl bg-[var(--surface-1)] p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">Bank
            <select className={input} value={institution} onChange={(e) => setInstitution(e.target.value)}>
              {INSTITUTIONS.map((i) => <option key={i}>{i}</option>)}
            </select></label>
          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">Account type
            <select className={input} value={accountType} onChange={(e) => setAccountType(e.target.value as AccountType)}>
              <option value="checking">Checking</option><option value="savings">Savings</option><option value="credit">Credit card</option>
            </select></label>
          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">Account name
            <input className={input} list="existing-accounts" placeholder={defaultName} value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            <datalist id="existing-accounts">{existing.map((a) => <option key={a.name} value={a.name}>{a.institution}</option>)}</datalist>
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
            {accountType === "credit" ? "Amount owed now (optional)" : "Current balance (optional)"}
            <input className={input} inputMode="decimal" placeholder={preview?.latestBalanceCents != null ? `from file: ${formatCents(Math.abs(preview.latestBalanceCents))}` : "e.g. 1234.56"}
                   value={balance} onChange={(e) => setBalance(e.target.value)} />
          </label>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {preview && (
        <div className="flex flex-col gap-3 rounded-xl bg-[var(--surface-1)] p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span><strong>{preview.count}</strong> transactions{preview.dateRange ? ` · ${preview.dateRange.from} → ${preview.dateRange.to}` : ""}</span>
            <span>Spending <strong>{formatCents(preview.spendingCents)}</strong></span>
            <span className="text-[var(--text-secondary)]">{preview.movementCount} payments/transfers/income (not spending)</span>
            {preview.otherCount > 0 && <span className="text-[var(--text-secondary)]">{preview.otherCount} uncategorized (fix later with rules)</span>}
            {preview.skippedCount > 0 && <span className="text-amber-600">⚠ {preview.skippedCount} rows skipped (line {preview.skipped[0].line}: {preview.skipped[0].reason})</span>}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={preview.flipped} onChange={(e) => setFlip(e.target.checked)} />
            Charges are positive in this file (flip signs){flip === undefined && preview.flipped ? " · auto-detected" : ""}
          </label>
          <p className="text-xs text-[var(--text-secondary)]">Check: purchases should show as negative and payments or deposits as positive.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-[var(--text-secondary)]">
                <tr><th className="py-1">Date</th><th>Description</th><th>Merchant</th><th>Category</th><th className="text-right">Amount</th></tr>
              </thead>
              <tbody>{preview.sample.map((t, i) => (
                <tr key={i} className="border-t border-[var(--grid)]">
                  <td className="whitespace-nowrap py-1 pr-3 tabular-nums text-[var(--text-secondary)]">{t.date}</td>
                  <td className="pr-3">{t.description}</td>
                  <td className="pr-3 text-[var(--text-secondary)]">{t.merchant ?? "—"}</td>
                  <td className="pr-3 text-[var(--text-secondary)]">{pretty(t.detailed.startsWith(t.category + "_") ? t.detailed.slice(t.category.length + 1) : t.category)}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{t.amountCents > 0 ? "+" : ""}{formatCents(t.amountCents)}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
          <button disabled={busy} onClick={commit} className="self-start rounded-md bg-[var(--series-1)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? "Importing…" : `Import ${preview.count} transactions into “${accountName || defaultName}”`}
          </button>
        </div>
      )}

      {result && (
        <p className="rounded-xl bg-[var(--surface-1)] p-4 text-sm shadow-sm">
          ✓ {result} <Link href="/" className="underline">See dashboard</Link> · or import another file.
        </p>
      )}
    </div>
  );
}
