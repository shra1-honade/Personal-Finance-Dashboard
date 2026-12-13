import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDb, type DB } from "@/db/client";
import { items } from "@/db/schema";
import { ingest } from "@/sync/ingest";
import { generateDemo } from "@/providers/demo";
import { payPeriods } from "@/finance/pay-periods";
import { getAccounts, runReadOnlySql, searchTransactions, spendingBreakdown } from "@/chat/tools";
import { loadSpending } from "@/widgets/spending-by-category/load";

const now = new Date("2026-12-12T12:00:00Z");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pfd-"));
const file = path.join(dir, "t.db");
let db: DB;

beforeAll(() => {
  db = openDb(file);
  const item = db.insert(items).values({ provider: "demo", externalId: "demo", institutionName: "Demo" }).returning().get();
  ingest(db, item, generateDemo(now), now);
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("pay periods", () => {
  it("detects biweekly paydays and the open current period", () => {
    const p = payPeriods(db, now, 6);
    expect(p).toHaveLength(6);
    for (let i = 1; i < p.length; i++) {
      expect((Date.parse(p[i].start) - Date.parse(p[i - 1].start)) / 86_400_000).toBe(14);
    }
    expect(p.at(-1)!.isCurrent).toBe(true);
    // $750 goes to SoFi savings after every paycheck.
    expect(p.every((x) => x.movedToSavingsCents === 75_000)).toBe(true);
    // Savings transfers are not spending.
    expect(p.every((x) => x.netCents === x.incomeCents - x.spendingCents)).toBe(true);
  });
});

describe("chat tools", () => {
  it("lists the owner's four accounts with dollar balances", () => {
    const names = getAccounts(db).map((a) => a.name);
    expect(names).toEqual(expect.arrayContaining(["Chase Total Checking", "SoFi Savings", "Capital One Card", "Amex Card"]));
    expect(getAccounts(db).find((a) => a.name === "SoFi Savings")!.balance).toBe(24_600);
  });

  it("breaks spending down to the detailed category and excludes transfers", () => {
    const r = spendingBreakdown(db, { from: "2026-11-01", to: "2026-11-30", group_by: "category_detailed" });
    const labels = r.rows.map((x) => x.label);
    expect(labels).toContain("FOOD_AND_DRINK_COFFEE");
    expect(labels.some((l) => l.startsWith("LOAN_PAYMENTS") || l.startsWith("TRANSFER"))).toBe(false);
    const coffee = spendingBreakdown(db, { from: "2026-11-01", to: "2026-11-30", group_by: "merchant", category: "FOOD_AND_DRINK_COFFEE" });
    expect(coffee.rows.map((x) => x.label)).toEqual(["Blue Bottle Coffee"]);
  });

  it("searches transactions by merchant and account, amounts in dollars", () => {
    const r = searchTransactions(db, { text: "netflix", account: "Capital One", limit: 3 });
    expect(r.transactions).toHaveLength(3);
    expect(r.transactions[0]).toMatchObject({ merchant: "Netflix", amount: -15.49, account: "Capital One Card" });
  });

  it("run_sql is read-only and single-statement", () => {
    expect(runReadOnlySql(file, "SELECT COUNT(*) AS n FROM accounts")).toMatchObject({ rows: [{ n: 4 }] });
    expect(runReadOnlySql(file, "DELETE FROM transactions")).toHaveProperty("error");
    expect(runReadOnlySql(file, "SELECT 1; DELETE FROM transactions")).toHaveProperty("error");
    // Even a writing CTE is blocked by the read-only connection itself.
    expect(runReadOnlySql(file, "WITH x AS (SELECT 1) UPDATE accounts SET name = 'x'")).toHaveProperty("error");
  });
});

describe("spending widget", () => {
  it("nests detailed categories under each top-level category", () => {
    const food = loadSpending({ db, now }, { top: 10 }).rows.find((r) => r.slug === "FOOD_AND_DRINK")!;
    expect(food.children.map((c) => c.name)).toEqual(expect.arrayContaining(["Coffee", "Groceries"]));
    expect(food.children.reduce((s, c) => s + c.cents, 0)).toBe(food.cents);
  });
});
