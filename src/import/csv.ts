/** RFC 4180-ish CSV parser: quotes, escaped quotes, CRLF, BOM. Returns non-empty rows. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((f) => f.trim()));
}

export interface ColumnMap {
  date: number;
  description: number;
  amount?: number;           // single signed column
  debit?: number;            // or a debit/credit pair
  credit?: number;
  balance?: number;
  category?: number;
}

const find = (header: string[], ...patterns: RegExp[]) => {
  for (const p of patterns) {
    const i = header.findIndex((h) => p.test(h));
    if (i >= 0) return i;
  }
  return undefined;
};

/** Finds the columns we need by header name. Throws with a clear message if it can't. */
export function detectColumns(header: string[]): ColumnMap {
  const h = header.map((x) => x.trim().toLowerCase());
  const date = find(h, /^transaction date$/, /^trans(\.|action)? ?date$/, /^date$/, /^posting date$/, /^post(ed)? date$/, /date/);
  const description = find(h, /^description$/, /^(payee|merchant|name)$/, /description/, /^memo$/);
  const amount = find(h, /^amount$/, /^amount \(usd\)$/, /amount/);
  const debit = find(h, /^debit$/, /debit/, /withdrawal/);
  const credit = find(h, /^credit$/, /credit/, /deposit/);
  const balance = find(h, /balance/);
  const category = find(h, /^category$/, /category/);
  if (date === undefined) throw new Error("Couldn't find a date column.");
  if (description === undefined) throw new Error("Couldn't find a description column.");
  if (amount === undefined && (debit === undefined || credit === undefined)) {
    throw new Error("Couldn't find an Amount column (or Debit + Credit columns).");
  }
  return amount !== undefined ? { date, description, amount, balance, category } : { date, description, debit, credit, balance, category };
}

/** Best guess of where an export came from, from its header. Only a hint for the UI. */
export function guessSource(header: string[]): { institution: string; accountType: "checking" | "savings" | "credit" } | null {
  const h = header.map((x) => x.trim().toLowerCase()).join("|");
  if (h.includes("card no.") && h.includes("debit") && h.includes("credit")) return { institution: "Capital One", accountType: "credit" };
  if (h.startsWith("details|posting date")) return { institution: "Chase", accountType: "checking" };
  if (h.includes("transaction date|post date") && h.includes("category")) return { institution: "Chase", accountType: "credit" };
  if (/^date\|description\|(card member\|account #\|)?amount/.test(h)) return { institution: "Amex", accountType: "credit" };
  return null;
}

/** "01/31/2026", "1/3/26", "2026-01-31" → "2026-01-31". */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  }
  return null;
}

/** "$1,234.56", "-12.30", "(45.00)", "−7" → cents. Empty → null. */
export function parseMoney(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  let s = raw.trim().replace(/[$,\s]/g, "").replace(/−/g, "-");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.startsWith("-")) { neg = !neg; s = s.slice(1); }
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  return neg ? -cents : cents;
}
