import type { DB } from "@/db/client";
import { items, type Item } from "@/db/schema";
import { eq } from "drizzle-orm";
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
  const results: { itemId: number; ok: boolean; stats?: IngestStats; error?: string }[] = [];
  for (const item of db.select().from(items).all()) {
    try { results.push({ itemId: item.id, ok: true, stats: await syncItem(db, item) }); }
    catch (e) { results.push({ itemId: item.id, ok: false, error: (e as Error).message }); }
  }
  return results;
}
