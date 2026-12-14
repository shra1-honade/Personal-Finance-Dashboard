import { and, eq, inArray, sql } from "drizzle-orm";
import type { DB } from "@/db/client";
import { accounts, balanceSnapshots, categoryRules, items, transactions, type Item } from "@/db/schema";
import { matchRule } from "@/finance/rules";
import { CATEGORY_SLUGS } from "@/db/categories";
import { isoDate } from "@/lib/dates";
import type { NormalizedTxn, SyncResult } from "@/providers/types";

export interface IngestStats { accounts: number; added: number; modified: number; removed: number }

/**
 * The ONLY writer for provider data. Applies a SyncResult atomically:
 * upsert accounts → snapshot today's balances → apply txn add/modify/remove → save cursor.
 */
export function ingest(db: DB, item: Item, result: SyncResult, now = new Date()): IngestStats {
  return db.transaction((tx) => {
    const accountIds = new Map<string, number>();
    for (const a of result.accounts) {
      const row = tx.insert(accounts)
        .values({ itemId: item.id, ...a })
        .onConflictDoUpdate({
          target: [accounts.itemId, accounts.externalId],
          set: { name: a.name, mask: a.mask, type: a.type, subtype: a.subtype, kind: a.kind,
                 currency: a.currency, balanceCents: a.balanceCents, updatedAt: sql`(datetime('now'))` },
        })
        .returning({ id: accounts.id }).get();
      accountIds.set(a.externalId, row.id);
    }

    // Accounts not in this result (incremental syncs) still need ids for their txns.
    const existing = tx.select({ id: accounts.id, ext: accounts.externalId })
      .from(accounts).where(eq(accounts.itemId, item.id)).all();
    for (const e of existing) if (!accountIds.has(e.ext)) accountIds.set(e.ext, e.id);

    const snapshots = [
      ...(result.balanceHistory ?? []),
      ...result.accounts.map((a) => ({ date: isoDate(now), accountExternalId: a.externalId, balanceCents: a.balanceCents })),
    ];
    for (const s of snapshots) {
      const accountId = accountIds.get(s.accountExternalId);
      if (accountId === undefined) continue;
      tx.insert(balanceSnapshots).values({ accountId, date: s.date, balanceCents: s.balanceCents })
        .onConflictDoUpdate({ target: [balanceSnapshots.accountId, balanceSnapshots.date], set: { balanceCents: s.balanceCents } })
        .run();
    }

    const rules = tx.select().from(categoryRules).all();
    const toRow = (t: NormalizedTxn) => {
      const accountId = accountIds.get(t.accountExternalId);
      if (accountId === undefined) throw new Error(`Unknown account ${t.accountExternalId} for txn ${t.externalId}`);
      return {
        accountId, externalId: t.externalId, date: t.date, amountCents: t.amountCents,
        merchant: t.merchant ?? null, description: t.description, pending: t.pending,
        category: CATEGORY_SLUGS.has(t.category) ? t.category : "OTHER",
        categoryDetailed: t.categoryDetailed ?? null,
      };
    };

    for (const t of [...result.added, ...result.modified]) {
      const row = toRow(t);
      const rule = matchRule(rules, row.merchant, row.description);
      const ruled = rule ? { categoryOverride: rule.category, overrideSource: `rule:${rule.pattern}` } : {};
      // categoryOverride and notes are deliberately NOT in `set`: user edits survive re-syncs.
      // Rules apply on first insert; existing rows were handled when the rule was created.
      tx.insert(transactions).values({ ...row, ...ruled }).onConflictDoUpdate({
        target: transactions.externalId,
        set: { accountId: row.accountId, date: row.date, amountCents: row.amountCents, merchant: row.merchant,
               description: row.description, category: row.category,
               categoryDetailed: row.categoryDetailed, pending: row.pending },
      }).run();
    }

    if (result.removed.length) {
      tx.delete(transactions).where(and(
        inArray(transactions.externalId, result.removed),
        inArray(transactions.accountId, [...new Set(accountIds.values())]),
      )).run();
    }

    tx.update(items)
      .set({ cursor: result.nextCursor ?? item.cursor, lastSyncedAt: now.toISOString(), status: "ok" })
      .where(eq(items.id, item.id)).run();

    return { accounts: result.accounts.length, added: result.added.length,
             modified: result.modified.length, removed: result.removed.length };
  });
}
