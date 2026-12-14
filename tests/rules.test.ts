import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDb, type DB } from "@/db/client";
import { items, transactions, type Item } from "@/db/schema";
import { ingest } from "@/sync/ingest";
import { applyCategoryChoice, deleteRule, listRules, setTransactionCategory, upsertRule } from "@/finance/rules";
import { spendingBy } from "@/finance/spending";
import type { SyncResult } from "@/providers/types";

const now = new Date("2026-12-14T12:00:00Z");
let db: DB, item: Item;
const txn = (id: string, merchant: string, cents: number, category = "FOOD_AND_DRINK", detailed = "FOOD_AND_DRINK_COFFEE") =>
  ({ externalId: id, accountExternalId: "c", date: "2026-12-10", amountCents: cents, merchant, description: merchant.toUpperCase(),
     category, categoryDetailed: detailed, pending: false });
const sync = (added: SyncResult["added"]) => ingest(db, item, {
  accounts: [{ externalId: "c", name: "Card", type: "credit", kind: "liability", currency: "USD", balanceCents: 0 }],
  added, modified: [], removed: [] }, now);
const cat = (id: string) => {
  const t = db.select().from(transactions).where(eq(transactions.externalId, id)).get()!;
  return { cat: t.categoryOverride ?? t.category, src: t.overrideSource };
};

beforeEach(() => {
  db = openDb(":memory:");
  item = db.insert(items).values({ provider: "demo", externalId: "x", institutionName: "X" }).returning().get();
  sync([txn("a", "Blue Bottle", -500), txn("b", "Blue Bottle", -600), txn("c", "Uber", -1500, "TRANSPORTATION", "TRANSPORTATION_TAXIS")]);
});

describe("category rules", () => {
  it("apply to existing and future matching transactions", () => {
    expect(upsertRule(db, "Blue Bottle", "ENTERTAINMENT")).toBe(2);
    expect(cat("a")).toEqual({ cat: "ENTERTAINMENT", src: "rule:blue bottle" });
    sync([txn("d", "Blue Bottle", -700)]);
    expect(cat("d").cat).toBe("ENTERTAINMENT");
    expect(cat("c").cat).toBe("TRANSPORTATION");
  });

  it("never override a manual choice", () => {
    setTransactionCategory(db, db.select().from(transactions).where(eq(transactions.externalId, "a")).get()!.id, "TRAVEL");
    upsertRule(db, "blue bottle", "ENTERTAINMENT");
    expect(cat("a")).toEqual({ cat: "TRAVEL", src: "manual" });
    expect(cat("b").cat).toBe("ENTERTAINMENT");
  });

  it("deleting a rule restores the source category, keeps manual edits", () => {
    upsertRule(db, "blue bottle", "ENTERTAINMENT");
    setTransactionCategory(db, db.select().from(transactions).where(eq(transactions.externalId, "b")).get()!.id, "TRAVEL");
    deleteRule(db, listRules(db)[0].id);
    expect(cat("a")).toEqual({ cat: "FOOD_AND_DRINK", src: null });
    expect(cat("b")).toEqual({ cat: "TRAVEL", src: "manual" });
  });

  it("undo after delete re-applies the rule to the same rows", () => {
    const applied = upsertRule(db, "blue bottle", "ENTERTAINMENT");
    const removed = deleteRule(db, listRules(db).find((r) => r.pattern === "blue bottle")!.id)!;
    expect(removed).toMatchObject({ pattern: "blue bottle", category: "ENTERTAINMENT" });
    expect(removed.restored).toBe(applied);
    expect(upsertRule(db, removed.pattern, removed.category)).toBe(applied);
    expect(cat("a").cat).toBe("ENTERTAINMENT");
  });

  it("'Every … charge' then deleting the rule restores the clicked row too", () => {
    const id = db.select().from(transactions).where(eq(transactions.externalId, "a")).get()!.id;
    applyCategoryChoice(db, { id, category: "ENTERTAINMENT", merchantPattern: "Blue Bottle" });
    expect(cat("a")).toEqual({ cat: "ENTERTAINMENT", src: "rule:blue bottle" });
    deleteRule(db, listRules(db).find((r) => r.pattern === "blue bottle")!.id);
    expect(cat("a")).toEqual({ cat: "FOOD_AND_DRINK", src: null });
  });

  it("'Only this one' is a manual choice that survives rules", () => {
    const id = db.select().from(transactions).where(eq(transactions.externalId, "a")).get()!.id;
    applyCategoryChoice(db, { id, category: "TRAVEL" });
    expect(cat("a")).toEqual({ cat: "TRAVEL", src: "manual" });
    setTransactionCategory(db, id, null);
  });

  it("re-sync does not undo overrides", () => {
    upsertRule(db, "blue bottle", "ENTERTAINMENT");
    ingest(db, item, { accounts: [], added: [], modified: [txn("a", "Blue Bottle", -550)], removed: [] }, now);
    expect(cat("a").cat).toBe("ENTERTAINMENT");
  });

  it("rejects bad input", () => {
    expect(() => upsertRule(db, "x", "FOOD_AND_DRINK")).toThrow();
    expect(() => upsertRule(db, "blue", "NOPE")).toThrow();
  });
});

describe("overrides flow into detailed breakdowns", () => {
  it("an overridden coffee charge is no longer counted as coffee", () => {
    upsertRule(db, "blue bottle", "ENTERTAINMENT");
    const rows = spendingBy(db, { from: "2026-12-01", to: "2026-12-31", groupBy: "category_detailed" });
    expect(rows.map((r) => r.label)).not.toContain("FOOD_AND_DRINK_COFFEE");
    expect(rows.find((r) => r.label === "ENTERTAINMENT")!.cents).toBe(1100);
  });
});
