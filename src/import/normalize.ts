import { createHash } from "node:crypto";
import type { NormalizedTxn } from "@/providers/types";
import { categorize } from "./categorize";
import { detectColumns, guessSource, parseCsv, parseDate, parseMoney, type ColumnMap } from "./csv";

export type AccountType = "checking" | "savings" | "credit";

export interface ParsedImport {
  columns: ColumnMap;
  header: string[];
  guess: ReturnType<typeof guessSource>;
  /** True when we flipped signs so that money out is negative (e.g. Amex lists charges as positive). */
  flipped: boolean;
  txns: NormalizedTxn[];
  skipped: { line: number; reason: string }[];
  /** Latest balance from a Balance column, if present (app sign convention). */
  latestBalanceCents: number | null;
  balanceHistory: { date: string; balanceCents: number }[];
  dateRange: { from: string; to: string } | null;
}

/**
 * CSV text → normalized transactions in the app's conventions (in +, out −), categorized.
 * `flip`: undefined = auto-detect; true/false = force.
 */
export function normalizeCsv(text: string, opts: { accountKey: string; accountType: AccountType; flip?: boolean }): ParsedImport {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error("The file has no transactions.");
  const header = rows[0];
  const columns = detectColumns(header);
  const skipped: ParsedImport["skipped"] = [];

  type Raw = { line: number; date: string; desc: string; cents: number; balance: number | null; srcCat?: string };
  const raw: Raw[] = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const date = parseDate(r[columns.date] ?? "");
    const desc = (r[columns.description] ?? "").replace(/\s+/g, " ").trim();
    let cents: number | null;
    if (columns.amount !== undefined) cents = parseMoney(r[columns.amount]);
    else {
      // Debit/credit pair: debit = money out (or charge), credit = money in (or payment).
      const d = parseMoney(r[columns.debit!]) ?? 0, c = parseMoney(r[columns.credit!]) ?? 0;
      cents = (r[columns.debit!] || r[columns.credit!]) ? Math.abs(c) - Math.abs(d) : null;
    }
    if (!date) return skipped.push({ line, reason: "unreadable date" });
    if (cents === null) return skipped.push({ line, reason: "no amount" });
    if (!desc) return skipped.push({ line, reason: "no description" });
    raw.push({ line, date, desc, cents, balance: columns.balance !== undefined ? parseMoney(r[columns.balance]) : null,
               srcCat: columns.category !== undefined ? r[columns.category] : undefined });
  });
  if (!raw.length) throw new Error("No rows could be read. Check that this is a transactions export.");

  // Sign: with a single Amount column on a credit card, most rows are purchases. If most are
  // positive, this export lists charges as positive (Amex-style), so flip.
  let flip = opts.flip;
  if (flip === undefined) {
    flip = columns.amount !== undefined && opts.accountType === "credit" && raw.filter((r) => r.cents > 0).length > raw.length / 2;
  }
  const sign = flip ? -1 : 1;

  // Stable ids: identical rows in one file get an occurrence index, so re-importing the same
  // (or an overlapping) export updates instead of duplicating.
  const seen = new Map<string, number>();
  const txns: NormalizedTxn[] = raw.map((r) => {
    const amountCents = r.cents * sign;
    const base = `${opts.accountKey}|${r.date}|${amountCents}|${r.desc.toLowerCase()}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const c = categorize(r.desc, amountCents, r.srcCat);
    return {
      externalId: `csv:${createHash("sha1").update(`${base}|${n}`).digest("hex").slice(0, 20)}`,
      accountExternalId: opts.accountKey, date: r.date, amountCents, description: r.desc,
      merchant: c.merchant, category: c.category, categoryDetailed: c.detailed, pending: false,
    };
  });

  // Balance column: the balance after the latest transaction of each day. Liabilities negative.
  const withBal = raw.filter((r) => r.balance !== null);
  // Bank accounts: balance as given. Cards: the export shows the amount owed → store negative.
  const toApp = (b: number) => (opts.accountType === "credit" ? -Math.abs(b) : b);
  const byDate = new Map<string, number>();
  // Exports are usually newest-first; the first row seen for a date is that day's closing balance.
  const newestFirst = raw[0].date >= raw.at(-1)!.date;
  for (const r of newestFirst ? withBal : [...withBal].reverse()) if (!byDate.has(r.date)) byDate.set(r.date, toApp(r.balance!));
  const balanceHistory = [...byDate].map(([date, balanceCents]) => ({ date, balanceCents })).sort((a, b) => a.date.localeCompare(b.date));

  const dates = txns.map((t) => t.date).sort();
  return {
    columns, header, guess: guessSource(header), flipped: flip, txns, skipped,
    latestBalanceCents: balanceHistory.at(-1)?.balanceCents ?? null, balanceHistory,
    dateRange: dates.length ? { from: dates[0], to: dates.at(-1)! } : null,
  };
}
