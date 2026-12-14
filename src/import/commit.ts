import { and, eq, inArray, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { accounts, balanceSnapshots, items, transactions } from "@/db/schema";
import { isoDate, startOfMonth } from "@/lib/dates";
import { ingest } from "@/sync/ingest";
import { normalizeCsv, type AccountType } from "./normalize";

export interface ImportRequest {
  text: string;
  institution: string;          // "Chase", "SoFi", …
  accountName: string;          // "Chase Total Checking"
  accountType: AccountType;
  flip?: boolean;               // undefined = auto
  /** Current balance in the app convention (cards negative). Overrides a Balance column. */
  currentBalanceCents?: number | null;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Parse only: what would be imported (for the preview step). */
export function previewImport(req: ImportRequest) {
  return normalizeCsv(req.text, { accountKey: slug(req.accountName), accountType: req.accountType, flip: req.flip });
}

/**
 * Import a CSV into an account (created on first import). Idempotent: re-importing the same or
 * an overlapping export updates existing rows instead of duplicating them.
 */
export function commitImport(db: DB, req: ImportRequest, now = new Date()) {
  const accountKey = slug(req.accountName);
  if (!accountKey) throw new Error("Account name is required.");
  const parsed = previewImport(req);

  const item = db.insert(items)
    .values({ provider: "csv", externalId: `csv:${slug(req.institution)}`, institutionName: req.institution.trim() })
    .onConflictDoUpdate({ target: items.externalId, set: { status: "ok" } }).returning().get();
  const existing = db.select().from(accounts)
    .where(and(eq(accounts.itemId, item.id), eq(accounts.externalId, accountKey))).get();

  const balanceKnown = req.currentBalanceCents != null || parsed.latestBalanceCents !== null;
  const balanceCents = req.currentBalanceCents ?? parsed.latestBalanceCents ?? existing?.balanceCents ?? 0;
  const already = new Set(parsed.txns.length
    ? db.select({ id: transactions.externalId }).from(transactions)
        .where(inArray(transactions.externalId, parsed.txns.map((t) => t.externalId))).all().map((r) => r.id)
    : []);

  ingest(db, item, {
    accounts: [{
      externalId: accountKey, name: req.accountName.trim(), type: req.accountType === "credit" ? "credit" : "depository",
      subtype: req.accountType === "credit" ? "credit card" : req.accountType,
      kind: req.accountType === "credit" ? "liability" : "asset", currency: "USD", balanceCents,
    }],
    added: parsed.txns, modified: [], removed: [],
    balanceHistory: parsed.balanceHistory.map((b) => ({ ...b, accountExternalId: accountKey })),
  }, now);

  // No Balance column but a known current balance: derive month-end balances backwards from
  // every transaction we hold for this account, so net-worth history covers the imported range.
  if (balanceKnown && !parsed.balanceHistory.length && parsed.dateRange) {
    const acct = db.select().from(accounts).where(and(eq(accounts.itemId, item.id), eq(accounts.externalId, accountKey))).get()!;
    const first = db.get<{ d: string }>(sql`SELECT MIN(date) AS d FROM transactions WHERE account_id = ${acct.id}`)!.d;
    for (let m = startOfMonth(new Date(`${first}T00:00:00Z`), 1); m <= now; m = startOfMonth(m, 1)) {
      const monthEnd = isoDate(new Date(m.getTime() - 86_400_000));
      const after = db.get<{ s: number | null }>(sql`
        SELECT SUM(amount_cents) AS s FROM transactions WHERE account_id = ${acct.id} AND date > ${monthEnd}`)!.s ?? 0;
      db.insert(balanceSnapshots).values({ accountId: acct.id, date: monthEnd, balanceCents: balanceCents - after })
        .onConflictDoUpdate({ target: [balanceSnapshots.accountId, balanceSnapshots.date], set: { balanceCents: balanceCents - after } }).run();
    }
  }

  return {
    institution: item.institutionName, account: req.accountName.trim(),
    added: parsed.txns.filter((t) => !already.has(t.externalId)).length,
    updated: parsed.txns.filter((t) => already.has(t.externalId)).length,
    skipped: parsed.skipped.length, flipped: parsed.flipped, dateRange: parsed.dateRange,
    balanceCents, balanceKnown,
  };
}

/** Remove the demo connection and everything under it (cascades to accounts, transactions, snapshots). */
export function removeDemoData(db: DB) {
  return db.delete(items).where(eq(items.provider, "demo")).run().changes;
}
