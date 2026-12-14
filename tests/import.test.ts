import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDb, type DB } from "@/db/client";
import { accounts, items, transactions } from "@/db/schema";
import { parseCsv, parseDate, parseMoney, detectColumns, guessSource } from "@/import/csv";
import { categorize, cleanMerchant } from "@/import/categorize";
import { normalizeCsv } from "@/import/normalize";
import { commitImport, removeDemoData } from "@/import/commit";
import { generateDemo } from "@/providers/demo";
import { ingest } from "@/sync/ingest";
import { spendingBy } from "@/finance/spending";

// Synthetic exports (invented data) in common layouts.
const CHASE_CHECKING = `Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #
CREDIT,12/12/2026,"ACME CORP PAYROLL PPD ID: 123",3100.00,ACH_CREDIT,5200.00,,
DEBIT,12/10/2026,"Online Transfer to SAV ...1234 transaction#: 999",-750.00,ACCT_XFER,2100.00,,
DEBIT,12/08/2026,"AMEX EPAYMENT ACH PMT",-412.10,ACH_DEBIT,2850.00,,
DEBIT,12/01/2026,"MAPLE APARTMENTS RENT",-2400.00,ACH_DEBIT,3262.10,,
`;
const CHASE_CARD = `Transaction Date,Post Date,Description,Category,Type,Amount,Memo
12/11/2026,12/12/2026,SQ *BLUE BOTTLE COFFEE,Food & Drink,Sale,-6.50,
12/09/2026,12/10/2026,TRADER JOE S #123,Groceries,Sale,-84.12,
12/05/2026,12/06/2026,Payment Thank You-Mobile,,Payment,500.00,
12/03/2026,12/04/2026,SOME LOCAL SHOP,Shopping,Sale,-25.00,
`;
const AMEX = `Date,Description,Amount
12/12/2026,NETFLIX.COM,17.99
12/10/2026,UBER   *TRIP,23.40
12/09/2026,"DELTA AIR LINES, ATLANTA",312.00
12/02/2026,AUTOPAY PAYMENT - THANK YOU,-400.00
`;
const CAPONE = `Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit
2026-12-11,2026-12-12,4242,DOORDASH*CHIPOTLE,Dining,31.20,
2026-12-07,2026-12-08,4242,SHELL OIL 57444,Gas/Automotive,48.00,
2026-12-03,2026-12-04,4242,CAPITAL ONE AUTOPAY PYMT,Payment/Credit,,250.00
`;
const SOFI = `Date,Description,Type,Amount,Current balance,Status
2026-12-10,Transfer from Chase,Deposit,750.00,24600.00,Posted
2026-11-28,Interest Paid,Interest,62.18,23850.00,Posted
`;

describe("csv primitives", () => {
  it("parses quotes, commas in quotes, CRLF and BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","he said ""hi"""\r\n')).toEqual([["a", "b"], ["x, y", 'he said "hi"']]);
  });
  it("parses dates and money", () => {
    expect(parseDate("1/3/26")).toBe("2026-01-03");
    expect(parseDate("2026-12-01")).toBe("2026-12-01");
    expect(parseMoney("$1,234.56")).toBe(123456);
    expect(parseMoney("(45.00)")).toBe(-4500);
    expect(parseMoney("")).toBeNull();
  });
  it("detects columns and guesses the source", () => {
    const h = parseCsv(CAPONE)[0];
    expect(detectColumns(h)).toMatchObject({ date: 0, description: 3, debit: 5, credit: 6, category: 4 });
    expect(guessSource(h)).toEqual({ institution: "Capital One", accountType: "credit" });
    expect(guessSource(parseCsv(CHASE_CHECKING)[0])?.institution).toBe("Chase");
    expect(guessSource(parseCsv(AMEX)[0])?.institution).toBe("Amex");
    expect(() => detectColumns(["foo", "bar"])).toThrow(/date/);
  });
});

describe("categorize", () => {
  it("money movement is never spending", () => {
    expect(categorize("ACME CORP PAYROLL", 310000).category).toBe("INCOME");
    expect(categorize("AMEX EPAYMENT ACH PMT", -41210).category).toBe("LOAN_PAYMENTS");
    expect(categorize("Online Transfer to SAV", -75000).category).toBe("TRANSFER_OUT");
    expect(categorize("Transfer from Chase", 75000).category).toBe("TRANSFER_IN");
  });
  it("merchant dictionary beats the bank's category, which beats OTHER", () => {
    expect(categorize("SQ *BLUE BOTTLE COFFEE", -650, "Food & Drink")).toMatchObject({ detailed: "FOOD_AND_DRINK_COFFEE", merchant: "Blue Bottle Coffee" });
    expect(categorize("DOORDASH*CHIPOTLE", -3120, "Dining").detailed).toBe("FOOD_AND_DRINK_RESTAURANT");
    expect(categorize("T-MOBILE", -8000).detailed).toBe("RENT_AND_UTILITIES_TELEPHONE");
    expect(categorize("SOME LOCAL SHOP", -2500, "Shopping").category).toBe("GENERAL_MERCHANDISE");
    expect(categorize("MYSTERY LLC", -2500).category).toBe("OTHER");
  });
  it("cleans merchant names", () => {
    expect(cleanMerchant("SQ *BLUE BOTTLE COFFEE #123 SAN FRANCISCO CA")).toBe("Blue Bottle Coffee");
    expect(categorize("TRADER JOE S #123", -100).merchant).toBe("Trader Joe's");
    expect(categorize("UBER   *TRIP", -100).merchant).toBe("Uber");
  });
});

describe("normalizeCsv signs", () => {
  it("keeps Chase card sign (charges negative)", () => {
    const r = normalizeCsv(CHASE_CARD, { accountKey: "c", accountType: "credit" });
    expect(r.flipped).toBe(false);
    expect(r.txns.find((t) => t.description.includes("BLUE"))!.amountCents).toBe(-650);
  });
  it("auto-flips Amex (charges positive)", () => {
    const r = normalizeCsv(AMEX, { accountKey: "a", accountType: "credit" });
    expect(r.flipped).toBe(true);
    expect(r.txns.find((t) => t.description.includes("NETFLIX"))!.amountCents).toBe(-1799);
    expect(r.txns.find((t) => t.description.includes("AUTOPAY"))).toMatchObject({ amountCents: 40000, category: "LOAN_PAYMENTS" });
  });
  it("handles Capital One debit/credit columns", () => {
    const r = normalizeCsv(CAPONE, { accountKey: "o", accountType: "credit" });
    expect(r.txns.map((t) => t.amountCents)).toEqual([-3120, -4800, 25000]);
  });
  it("respects a forced flip", () => {
    expect(normalizeCsv(AMEX, { accountKey: "a", accountType: "credit", flip: false }).txns[0].amountCents).toBe(1799);
  });
  it("reads closing balances from a Balance column", () => {
    const r = normalizeCsv(CHASE_CHECKING, { accountKey: "k", accountType: "checking" });
    expect(r.latestBalanceCents).toBe(520000);
    expect(r.balanceHistory.find((b) => b.date === "2026-12-01")!.balanceCents).toBe(326210);
  });
});

describe("commitImport", () => {
  let db: DB;
  const now = new Date("2026-12-14T12:00:00Z");
  beforeEach(() => { db = openDb(":memory:"); });

  it("creates the account, imports, and is idempotent on re-import", () => {
    const req = { text: AMEX, institution: "Amex", accountName: "Amex Card", accountType: "credit" as const, currentBalanceCents: -35339 };
    const first = commitImport(db, req, now);
    expect(first).toMatchObject({ added: 4, updated: 0, flipped: true });
    const again = commitImport(db, req, now);
    expect(again).toMatchObject({ added: 0, updated: 4 });
    expect(db.select().from(transactions).all()).toHaveLength(4);
    expect(db.select().from(accounts).get()).toMatchObject({ name: "Amex Card", kind: "liability", balanceCents: -35339 });
  });

  it("all four sources together: payments and transfers don't count as spending", () => {
    commitImport(db, { text: CHASE_CHECKING, institution: "Chase", accountName: "Chase Checking", accountType: "checking" }, now);
    commitImport(db, { text: CHASE_CARD, institution: "Chase", accountName: "Chase Card", accountType: "credit" }, now);
    commitImport(db, { text: AMEX, institution: "Amex", accountName: "Amex Card", accountType: "credit" }, now);
    commitImport(db, { text: CAPONE, institution: "Capital One", accountName: "Capital One Card", accountType: "credit" }, now);
    commitImport(db, { text: SOFI, institution: "SoFi", accountName: "SoFi Savings", accountType: "savings" }, now);
    const total = spendingBy(db, { from: "2026-12-01", to: "2026-12-31", groupBy: "category" }).reduce((s, r) => s + r.cents, 0);
    // rent 2400 + coffee 6.50 + groceries 84.12 + shop 25 + netflix 17.99 + uber 23.40 + delta 312 + doordash 31.20 + shell 48
    expect(total).toBe(240000 + 650 + 8412 + 2500 + 1799 + 2340 + 31200 + 3120 + 4800);
    expect(db.select().from(items).all().map((i) => i.institutionName).sort()).toEqual(["Amex", "Capital One", "Chase", "SoFi"]);
    expect(db.select().from(accounts).where(eq(accounts.name, "SoFi Savings")).get()!.balanceCents).toBe(2460000);
  });

  it("removeDemoData deletes only demo data", () => {
    const demo = db.insert(items).values({ provider: "demo", externalId: "demo", institutionName: "Demo" }).returning().get();
    ingest(db, demo, generateDemo(now), now);
    commitImport(db, { text: AMEX, institution: "Amex", accountName: "Amex Card", accountType: "credit" }, now);
    removeDemoData(db);
    expect(db.select().from(transactions).all()).toHaveLength(4);
    expect(db.select().from(accounts).all()).toHaveLength(1);
  });
});

describe("short history (fresh import)", () => {
  it("doesn't call things 'new' when there's no earlier history", async () => {
    const { detectRecurring } = await import("@/finance/recurring");
    const { computeInsights } = await import("@/finance/insights");
    const db = openDb(":memory:");
    const now = new Date("2026-12-14T12:00:00Z");
    commitImport(db, { text: `Date,Description,Amount
12/12/2026,NETFLIX.COM,17.99
12/09/2026,DELTA AIR LINES,312.00
11/12/2026,NETFLIX.COM,17.99
10/12/2026,NETFLIX.COM,17.99
`, institution: "Amex", accountName: "Amex Card", accountType: "credit" }, now);
    expect(detectRecurring(db, now).find((r) => r.merchant === "Netflix")!.isNew).toBe(false);
    expect(computeInsights(db, now).some((i) => i.id.startsWith("first-") || i.id.startsWith("newsub-"))).toBe(false);
  });
});
