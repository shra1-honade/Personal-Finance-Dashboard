import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDb, type DB } from "@/db/client";
import { items, transactions, type Item } from "@/db/schema";
import { ingest } from "@/sync/ingest";
import { normalizeAccount, normalizeTxn } from "@/providers/plaid";
import type { SyncResult } from "@/providers/types";
import { loadCashFlow } from "@/widgets/cash-flow/load";
import { loadSpending } from "@/widgets/spending-by-category/load";
import { loadNetWorth } from "@/widgets/net-worth/load";
import { generateDemo } from "@/providers/demo";

const now = new Date("2026-12-12T12:00:00Z");
let db: DB, item: Item;

const acct = (externalId: string, kind: "asset" | "liability", balanceCents: number) => ({
  externalId, name: externalId, type: kind === "asset" ? "depository" : "credit", kind, currency: "USD", balanceCents,
});
const txn = (externalId: string, accountExternalId: string, amountCents: number, category: string, date = "2026-12-05") => ({
  externalId, accountExternalId, amountCents, category, date, description: externalId, pending: false,
});
const result = (p: Partial<SyncResult>): SyncResult => ({ accounts: [], added: [], modified: [], removed: [], ...p });

beforeEach(() => {
  db = openDb(":memory:");
  item = db.insert(items).values({ provider: "demo", externalId: "x", institutionName: "Test" }).returning().get();
});

describe("ingest", () => {
  it("adds, modifies (keeping user overrides), and removes", () => {
    ingest(db, item, result({ accounts: [acct("chk", "asset", 1000)], added: [txn("t1", "chk", -500, "FOOD_AND_DRINK")] }), now);
    db.update(transactions).set({ categoryOverride: "TRAVEL" }).where(eq(transactions.externalId, "t1")).run();

    ingest(db, item, result({ modified: [txn("t1", "chk", -650, "FOOD_AND_DRINK")] }), now);
    const t1 = db.select().from(transactions).where(eq(transactions.externalId, "t1")).get()!;
    expect(t1.amountCents).toBe(-650);
    expect(t1.categoryOverride).toBe("TRAVEL");

    ingest(db, item, result({ removed: ["t1"] }), now);
    expect(db.select().from(transactions).all()).toHaveLength(0);
  });

  it("maps unknown categories to OTHER", () => {
    ingest(db, item, result({ accounts: [acct("chk", "asset", 0)], added: [txn("t", "chk", -1, "NOT_A_THING")] }), now);
    expect(db.select().from(transactions).get()!.category).toBe("OTHER");
  });

  it("is atomic: a bad row rolls back the whole sync", () => {
    expect(() => ingest(db, item, result({ accounts: [acct("chk", "asset", 0)], added: [txn("t", "nope", -1, "OTHER")] }), now)).toThrow();
    expect(db.select().from(transactions).all()).toHaveLength(0);
  });
});

describe("plaid normalization", () => {
  it("flips transaction sign: Plaid positive = outflow", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const t = normalizeTxn({ transaction_id: "a", account_id: "b", date: "2026-12-01", amount: 12.5, name: "Coffee",
      pending: false, merchant_name: null, personal_finance_category: { primary: "FOOD_AND_DRINK" } } as any);
    expect(t.amountCents).toBe(-1250);
  });
  it("stores credit balances as negative", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const a = normalizeAccount({ account_id: "c", name: "Card", type: "credit", balances: { current: 300 } } as any);
    expect(a.balanceCents).toBe(-30000);
    expect(a.kind).toBe("liability");
  });
});

describe("widgets", () => {
  beforeEach(() => {
    ingest(db, item, result({
      accounts: [acct("chk", "asset", 500_000), acct("card", "liability", -20_000)],
      added: [
        txn("pay", "chk", 300_000, "INCOME"),
        txn("food", "card", -8_000, "FOOD_AND_DRINK"),
        txn("rent", "chk", -150_000, "RENT_AND_UTILITIES"),
        // Card payment: both legs are transfers and must not count as spending.
        txn("cp-out", "chk", -8_000, "LOAN_PAYMENTS"),
        txn("cp-in", "card", 8_000, "LOAN_PAYMENTS"),
      ],
    }), now);
  });

  it("spending excludes transfers", () => {
    const s = loadSpending({ db, now }, { top: 5 });
    expect(s.totalCents).toBe(158_000);
    expect(s.rows.map((r) => r.slug)).toEqual(["RENT_AND_UTILITIES", "FOOD_AND_DRINK"]);
  });

  it("cash flow excludes transfers", () => {
    const m = loadCashFlow({ db, now }, { months: 3 }).months.at(-1)!;
    expect(m).toMatchObject({ month: "2026-12", incomeCents: 300_000, expenseCents: 158_000, netCents: 142_000 });
  });

  it("net worth = assets + (negative) liabilities", () => {
    const n = loadNetWorth({ db, now }, { months: 12 });
    expect(n).toMatchObject({ currentCents: 480_000, assetsCents: 500_000, liabilitiesCents: -20_000 });
  });
});

describe("demo provider", () => {
  it("ingests 12 months and yields a 12-point net-worth series", () => {
    ingest(db, item, generateDemo(now), now);
    expect(loadNetWorth({ db, now }, { months: 12 }).series).toHaveLength(12);
    // Biweekly: every complete month has 2 or 3 paychecks of $3,100 (+ small savings interest).
    for (const m of loadCashFlow({ db, now }, { months: 6 }).months.slice(0, -1)) {
      const paychecks = Math.floor(m.incomeCents / 310_000);
      expect([2, 3]).toContain(paychecks);
    }
  });
});
