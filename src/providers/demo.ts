import type { Item } from "@/db/schema";
import { isoDate, startOfMonth } from "@/lib/dates";
import type { NormalizedAccount, NormalizedTxn, Provider, SyncResult } from "./types";

/** Deterministic PRNG so demo data is stable across runs. */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const MERCHANTS: [string, string, number, number][] = [
  // merchant, category, min $, max $
  ["Trader Joe's", "FOOD_AND_DRINK", 35, 140],
  ["Blue Bottle Coffee", "FOOD_AND_DRINK", 5, 14],
  ["Chipotle", "FOOD_AND_DRINK", 11, 28],
  ["Amazon", "GENERAL_MERCHANDISE", 12, 160],
  ["Target", "GENERAL_MERCHANDISE", 20, 120],
  ["Shell", "TRANSPORTATION", 30, 70],
  ["Uber", "TRANSPORTATION", 9, 40],
  ["AMC Theatres", "ENTERTAINMENT", 15, 45],
  ["CVS Pharmacy", "MEDICAL", 8, 60],
  ["Delta Air Lines", "TRAVEL", 180, 520],
];

/** Generates 12 months of plausible history for one checking account and one credit card. */
export function generateDemo(now: Date, months = 12): SyncResult {
  const rand = rng(42);
  const between = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * 100);
  const added: NormalizedTxn[] = [];
  let n = 0;
  const txn = (acct: string, date: Date, cents: number, desc: string, category: string, merchant?: string) => {
    if (date > now) return;
    added.push({ externalId: `demo-${++n}`, accountExternalId: acct, date: isoDate(date),
                 amountCents: cents, description: desc, merchant: merchant ?? null, category, pending: false });
  };

  for (let m = -months + 1; m <= 0; m++) {
    const start = startOfMonth(now, m);
    const day = (d: number) => new Date(start.getTime() + (d - 1) * 86_400_000);
    txn("chk", day(1), 620000, "ACME CORP PAYROLL", "INCOME", "Acme Corp");
    txn("chk", day(15), 620000, "ACME CORP PAYROLL", "INCOME", "Acme Corp");
    txn("chk", day(2), -240000, "Rent - Maple Apartments", "RENT_AND_UTILITIES", "Maple Apartments");
    txn("chk", day(8), -between(80, 140), "PG&E", "RENT_AND_UTILITIES", "PG&E");
    txn("chk", day(10), -6500, "Comcast Internet", "RENT_AND_UTILITIES", "Comcast");
    txn("chk", day(20), -150000, "Transfer to Savings", "TRANSFER_OUT");
    let cardSpend = 0;
    const purchases = 22 + Math.floor(rand() * 10);
    for (let i = 0; i < purchases; i++) {
      // Travel (last entry) is rare: ~4% of purchases.
      const idx = rand() < 0.04 ? MERCHANTS.length - 1 : Math.floor(rand() * (MERCHANTS.length - 1));
      const [merchant, cat, lo, hi] = MERCHANTS[idx];
      const amt = between(lo, hi);
      cardSpend += amt;
      txn("card", day(1 + Math.floor(rand() * 28)), -amt, merchant.toUpperCase(), cat, merchant);
    }
    // Pay the month's card bill from checking: a transfer on both sides, never "spending".
    txn("chk", day(25), -cardSpend, "CHASE CARD AUTOPAY", "LOAN_PAYMENTS");
    txn("card", day(25), cardSpend, "AUTOPAY PAYMENT - THANK YOU", "LOAN_PAYMENTS");
  }

  // Balances: walk backwards from current balances using monthly net flows.
  const current = { chk: 1_245_000, sav: 2_850_000, card: -184_000 };
  const accounts: NormalizedAccount[] = [
    { externalId: "chk", name: "Everyday Checking", mask: "0001", type: "depository", subtype: "checking", kind: "asset", currency: "USD", balanceCents: current.chk },
    { externalId: "sav", name: "High-Yield Savings", mask: "0002", type: "depository", subtype: "savings", kind: "asset", currency: "USD", balanceCents: current.sav },
    { externalId: "card", name: "Sapphire Card", mask: "4242", type: "credit", subtype: "credit card", kind: "liability", currency: "USD", balanceCents: current.card },
  ];
  const balanceHistory: SyncResult["balanceHistory"] = [];
  for (let m = 1; m < months; m++) {
    const date = isoDate(new Date(startOfMonth(now, -m + 1).getTime() - 86_400_000)); // month-end
    const drift = (k: number) => Math.round((rand() - 0.5) * k);
    balanceHistory.push(
      { date, accountExternalId: "chk", balanceCents: current.chk - m * 45_000 + drift(120_000) },
      { date, accountExternalId: "sav", balanceCents: current.sav - m * 150_000 },
      { date, accountExternalId: "card", balanceCents: current.card + drift(80_000) },
    );
  }

  return { accounts, added, modified: [], removed: [], balanceHistory, nextCursor: null };
}

export const demoProvider: Provider = {
  id: "demo",
  async sync(_item: Item) {
    return generateDemo(new Date());
  },
};
