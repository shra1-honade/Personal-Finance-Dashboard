import { openDb } from "../src/db/client";
import { items } from "../src/db/schema";
import { syncItem } from "../src/providers";

const db = openDb(process.env.DATABASE_PATH ?? "./data/finance.db");
const item = db.insert(items)
  .values({ provider: "demo", externalId: "demo", institutionName: "Demo Bank" })
  .onConflictDoUpdate({ target: items.externalId, set: { status: "ok" } })
  .returning().get();
const stats = await syncItem(db, item);
console.log("Seeded demo data:", stats);
