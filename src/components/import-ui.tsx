"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatCents } from "@/lib/money";
import { FileSpreadsheet, FileUp } from "lucide-react";
import { Notice, Panel, btn, field, fieldLabel } from "@/components/ui";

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

  const defaultName = `${institution} ${accountType === "credit" ? "Card" : pretty(accountType)}`;
  const [dragging, setDragging] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      {!demoGone && (
        <Notice tone="info" action={
          <button className={btn.secondary} onClick={async () => {
            if (!confirm("Remove all demo accounts and transactions? Your imported data stays.")) return;
            await fetch("/api/import/commit", { method: "DELETE" }); setDemoGone(true);
          }}>Remove demo data</button>
        }>
          Demo data is still loaded. Remove it once your own accounts are in, so totals only count real money.
        </Notice>
      )}

      <label
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed bg-panel px-6 py-10 text-center transition-colors duration-150 focus-within:border-accent ${
          dragging ? "border-accent bg-accent-soft" : "border-line hover:border-accent/60"}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}>
        {file ? <FileSpreadsheet aria-hidden className="size-7 text-accent" /> : <FileUp aria-hidden className="size-7 text-muted" />}
        <span className="font-medium">{file ? file.name : "Choose a CSV file or drop it here"}</span>
        <span className="text-[13px] text-muted">{file ? "Choose a different file" : "One account per file"}</span>
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; /* allow re-picking the same file */ }} />
      </label>

      {file && (
        <Panel title="Which account is this?">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className={fieldLabel}>Bank
              <select className={field} value={institution} onChange={(e) => setInstitution(e.target.value)}>
                {INSTITUTIONS.map((i) => <option key={i}>{i}</option>)}
              </select></label>
            <label className={fieldLabel}>Account type
              <select className={field} value={accountType} onChange={(e) => setAccountType(e.target.value as AccountType)}>
                <option value="checking">Checking</option><option value="savings">Savings</option><option value="credit">Credit card</option>
              </select></label>
            <label className={fieldLabel}>Account name
              <input className={field} list="existing-accounts" placeholder={defaultName} value={accountName} onChange={(e) => setAccountName(e.target.value)} />
              <datalist id="existing-accounts">{existing.map((a) => <option key={a.name} value={a.name}>{a.institution}</option>)}</datalist>
            </label>
            <label className={fieldLabel}>
              {accountType === "credit" ? "Amount owed now (optional)" : "Current balance (optional)"}
              <input className={`${field} num`} inputMode="decimal" placeholder={preview?.latestBalanceCents != null ? `From file: ${formatCents(Math.abs(preview.latestBalanceCents))}` : "e.g. 1234.56"}
                     value={balance} onChange={(e) => setBalance(e.target.value)} />
            </label>
          </div>
        </Panel>
      )}

      {error && <Notice tone="bad">{error}</Notice>}

      {preview && (
        <Panel title="Check before importing" aside={preview.dateRange ? `${preview.dateRange.from} to ${preview.dateRange.to}` : undefined}>
          <div className="flex flex-col gap-4">
            <dl className="num grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div><dt className="text-[13px] text-muted">Transactions</dt><dd className="text-lg font-semibold">{preview.count}</dd></div>
              <div><dt className="text-[13px] text-muted">Spending</dt><dd className="text-lg font-semibold">{formatCents(preview.spendingCents)}</dd></div>
              <div><dt className="text-[13px] text-muted">Payments, transfers, income</dt><dd className="text-lg font-semibold">{preview.movementCount}</dd></div>
              <div><dt className="text-[13px] text-muted">Uncategorized</dt><dd className="text-lg font-semibold">{preview.otherCount}</dd></div>
            </dl>
            {preview.skippedCount > 0 && (
              <Notice tone="warn">{preview.skippedCount} rows couldn&apos;t be read and will be skipped. First one: line {preview.skipped[0].line}, {preview.skipped[0].reason}.</Notice>
            )}
            <div className="flex flex-col gap-1 rounded-lg bg-panel-2 px-4 py-3">
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={preview.flipped} onChange={(e) => setFlip(e.target.checked)} />
                Charges are positive in this file, so flip the signs{flip === undefined && preview.flipped ? " (detected automatically)" : ""}
              </label>
              <p className="pl-[1.6rem] text-[13px] text-muted">Purchases should show as negative below, and payments or deposits as positive.</p>
            </div>
            <div className="-mx-5 overflow-x-auto px-5" tabIndex={0} role="region" aria-label="Preview of the first rows">
              <table className="num w-full min-w-[640px] text-sm">
                <thead className="text-left text-[13px] text-muted">
                  <tr className="border-b border-line"><th className="py-2 pr-3 font-medium">Date</th><th className="pr-3 font-medium">Description</th><th className="pr-3 font-medium">Merchant</th><th className="pr-3 font-medium">Category</th><th className="text-right font-medium">Amount</th></tr>
                </thead>
                <tbody>{preview.sample.map((t, i) => (
                  <tr key={i} className="border-b border-grid last:border-0">
                    <td className="whitespace-nowrap py-2 pr-3 text-muted">{t.date}</td>
                    <td className="pr-3">{t.description}</td>
                    <td className="pr-3 text-muted">{t.merchant ?? "Unknown"}</td>
                    <td className="pr-3 text-muted">{pretty(t.detailed.startsWith(t.category + "_") ? t.detailed.slice(t.category.length + 1) : t.category)}</td>
                    <td className={`whitespace-nowrap text-right font-medium ${t.amountCents > 0 ? "text-good" : ""}`}>{t.amountCents > 0 ? "+" : ""}{formatCents(t.amountCents)}</td>
                  </tr>))}
                </tbody>
              </table>
            </div>
            <button disabled={busy} onClick={commit} className={`${btn.primary} self-start`}>
              {busy ? "Importing" : `Import ${preview.count} transactions into ${accountName || defaultName}`}
            </button>
          </div>
        </Panel>
      )}

      {result && (
        <Notice tone="good" action={<Link href="/" className={btn.secondary}>See overview</Link>}>
          {result} You can import another file now.
        </Notice>
      )}
    </div>
  );
}
