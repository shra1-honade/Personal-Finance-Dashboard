import type { DB } from "@/db/client";
import { items, type Item } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { ingest, type IngestStats } from "@/sync/ingest";
import { demoProvider } from "./demo";
import { plaidErrorCode, plaidProvider } from "./plaid";
import type { Provider } from "./types";

const providers: Partial<Record<Item["provider"], Provider>> = {
  demo: demoProvider,
  plaid: plaidProvider,
};

export async function syncItem(db: DB, item: Item): Promise<IngestStats> {
  const provider = providers[item.provider];
  if (!provider) throw new Error(`No provider for ${item.provider}`);
  try {
    return ingest(db, item, await provider.sync(item));
  } catch (err) {
    const code = plaidErrorCode(err);
    db.update(items).set({ status: code === "ITEM_LOGIN_REQUIRED" ? "login_required" : "error" })
      .where(eq(items.id, item.id)).run();
    throw err;
  }
}

export async function syncAll(db: DB) {
  const results: { itemId: number; institution: string; ok: boolean; stats?: IngestStats; newRows?: number; error?: string }[] = [];
  for (const item of db.select().from(items).all()) {
    const institution = item.institutionName;
    try {
      const count = () => db.get<{ n: number }>(sql`SELECT COUNT(*) AS n FROM transactions t JOIN accounts a ON a.id = t.account_id WHERE a.item_id = ${item.id}`)!.n;
      const before = count();
      const stats = await syncItem(db, item);
      results.push({ itemId: item.id, institution, ok: true, stats, newRows: Math.max(0, count() - before) });
    }
    catch (e) { results.push({ itemId: item.id, institution, ok: false, error: (e as Error).message }); }
  }
  return results;
}
