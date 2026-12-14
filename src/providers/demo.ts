import type { Item } from "@/db/schema";
import { isoDate, startOfMonth } from "@/lib/dates";
import type { NormalizedAccount, NormalizedTxn, Provider, SyncResult } from "./types";

/**
 * Demo data shaped like the owner's setup (see context/user-profile.md):
 * Chase checking, SoFi savings, Capital One + Amex cards, biweekly pay with a
 * savings transfer after each paycheck, monthly card autopay, subscriptions.
 * All amounts are invented.
 */

/** Deterministic PRNG so demo data is stable across runs. */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const DAY = 86_400_000;
const PAYDAY_ANCHOR = Date.UTC(2026, 0, 2); // a Friday; paydays every 14 days from here
const PAYCHECK = 310_000;
const SAVE_PER_PAYCHECK = 75_000;

type Card = "capone" | "amex";
// merchant, primary, detailed, card, min $, max $, weight
const MERCHANTS: [string, string, string, Card, number, number, number][] = [
  ["Trader Joe's", "FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES", "amex", 35, 140, 5],
  ["Blue Bottle Coffee", "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", "amex", 5, 14, 6],
  ["Chipotle", "FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD", "capone", 11, 28, 3],
  ["DoorDash", "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", "capone", 22, 65, 3],
  ["Amazon", "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_ONLINE_MARKETPLACES", "capone", 12, 160, 3],
  ["Target", "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SUPERSTORES", "amex", 20, 120, 2],
  ["Shell", "TRANSPORTATION", "TRANSPORTATION_GAS", "capone", 30, 70, 3],
  ["Uber", "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", "amex", 9, 40, 2],
  ["AMC Theatres", "ENTERTAINMENT", "ENTERTAINMENT_TV_AND_MOVIES", "capone", 15, 45, 1],
  ["CVS Pharmacy", "MEDICAL", "MEDICAL_PHARMACIES_AND_SUPPLEMENTS", "amex", 8, 60, 1],
];
const SUBSCRIPTIONS: [string, string, string, Card | "chk", number, number][] = [
  // merchant, primary, detailed, account, day of month, cents
  ["Netflix", "ENTERTAINMENT", "ENTERTAINMENT_TV_AND_MOVIES", "capone", 7, 1549],
  ["Spotify", "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO", "amex", 12, 1199],
  ["Planet Fitness", "PERSONAL_CARE", "PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS", "chk", 17, 2499],
];

export function generateDemo(now: Date, months = 12): SyncResult {
  const rand = rng(42);
  const between = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * 100);
  const totalWeight = MERCHANTS.reduce((s, m) => s + m[6], 0);
  const pickMerchant = () => {
    let r = rand() * totalWeight;
    for (const m of MERCHANTS) if ((r -= m[6]) < 0) return m;
    return MERCHANTS[0];
  };

  const added: NormalizedTxn[] = [];
  let n = 0;
  const txn = (acct: string, date: Date, cents: number, description: string, category: string,
               categoryDetailed: string, merchant: string | null = null) => {
    if (date > now) return;
    added.push({ externalId: `demo-${++n}`, accountExternalId: acct, date: isoDate(date), amountCents: cents,
                 description, merchant, category, categoryDetailed, pending: false });
  };
  const start = startOfMonth(now, -months + 1);

  // Biweekly paychecks, each followed next day by a transfer to SoFi savings.
  for (let t = PAYDAY_ANCHOR - 30 * 14 * DAY; t <= now.getTime(); t += 14 * DAY) {
    if (t < start.getTime()) continue;
    const pay = new Date(t);
    txn("chk", pay, PAYCHECK, "ACME CORP PAYROLL", "INCOME", "INCOME_WAGES", "Acme Corp");
    const next = new Date(t + DAY);
    txn("chk", next, -SAVE_PER_PAYCHECK, "Transfer to SoFi Savings", "TRANSFER_OUT", "TRANSFER_OUT_SAVINGS");
    txn("sav", next, SAVE_PER_PAYCHECK, "Transfer from Chase Checking", "TRANSFER_IN", "TRANSFER_IN_SAVINGS");
  }

  for (let m = -months + 1; m <= 0; m++) {
    const ms = startOfMonth(now, m);
    const day = (d: number) => new Date(ms.getTime() + (d - 1) * DAY);
    txn("chk", day(1), -240000, "Rent - Maple Apartments", "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_RENT", "Maple Apartments");
    txn("chk", day(8), -between(80, 140), "PG&E", "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_GAS_AND_ELECTRICITY", "PG&E");
    txn("chk", day(10), -6500, "Comcast Internet", "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_INTERNET_AND_CABLE", "Comcast");
    txn("sav", day(28), between(55, 75), "Interest Paid", "INCOME", "INCOME_INTEREST_EARNED", "SoFi");
    for (const [merchant, cat, det, acct, d, cents] of SUBSCRIPTIONS) {
      // Netflix raised its price 2 months ago (exercises price-increase detection).
      const price = merchant === "Netflix" && m >= -1 ? 1799 : cents;
      txn(acct, day(d), -price, merchant.toUpperCase(), cat, det, merchant);
    }
    // A subscription started 3 months ago (exercises "new recurring" detection).
    if (m >= -2) txn("amex", day(3), -1299, "HEADSPACE", "PERSONAL_CARE", "PERSONAL_CARE_OTHER_PERSONAL_CARE", "Headspace");

    const purchases = 26 + Math.floor(rand() * 10);
    for (let i = 0; i < purchases; i++) {
      const [merchant, cat, det, card, lo, hi] = pickMerchant();
      txn(card, day(1 + Math.floor(rand() * 28)), -between(lo, hi), merchant.toUpperCase(), cat, det, merchant);
    }
    if (rand() < 0.15) txn("amex", day(14), -between(180, 520), "DELTA AIR LINES", "TRAVEL", "TRAVEL_FLIGHTS", "Delta Air Lines");
  }

  // Recent anomalies (exercise the insights rules): an unusually large DoorDash order and a
  // first-time big purchase.
  txn("capone", new Date(now.getTime() - 3 * DAY), -11842, "DOORDASH", "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", "DoorDash");
  txn("amex", new Date(now.getTime() - 5 * DAY), -34900, "APPLE STORE", "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_ELECTRONICS", "Apple Store");

  // Each card is autopaid in full from Chase on the 25th for everything charged before then.
  for (const [card, label] of [["capone", "CAPITAL ONE AUTOPAY"], ["amex", "AMEX EPAYMENT"]] as const) {
    for (let m = -months + 1; m <= 0; m++) {
      const due = new Date(startOfMonth(now, m).getTime() + 24 * DAY);
      if (due > now) continue;
      const owed = -added.filter((t) => t.accountExternalId === card && t.date < isoDate(due)).reduce((s, t) => s + t.amountCents, 0);
      if (owed <= 0) continue;
      txn("chk", due, -owed, label, "LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT");
      txn(card, due, owed, "PAYMENT - THANK YOU", "LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT");
    }
  }

  // Balances: cards = sum of their transactions (start at 0 owed); bank accounts end at a set
  // current balance. History is derived backwards from transactions, so it is consistent.
  const sumFor = (acct: string, after = "") =>
    added.filter((t) => t.accountExternalId === acct && t.date > after).reduce((s, t) => s + t.amountCents, 0);
  const current: Record<string, number> = {
    chk: 845_000, sav: 2_460_000, capone: sumFor("capone"), amex: sumFor("amex"),
  };
  const accounts: NormalizedAccount[] = [
    { externalId: "chk", name: "Chase Total Checking", mask: "0001", type: "depository", subtype: "checking", kind: "asset", currency: "USD", balanceCents: current.chk },
    { externalId: "sav", name: "SoFi Savings", mask: "0002", type: "depository", subtype: "savings", kind: "asset", currency: "USD", balanceCents: current.sav },
    { externalId: "capone", name: "Capital One Card", mask: "4242", type: "credit", subtype: "credit card", kind: "liability", currency: "USD", balanceCents: current.capone },
    { externalId: "amex", name: "Amex Card", mask: "1005", type: "credit", subtype: "credit card", kind: "liability", currency: "USD", balanceCents: current.amex },
  ];
  const balanceHistory: NonNullable<SyncResult["balanceHistory"]> = [];
  for (let m = 1; m < months; m++) {
    const date = isoDate(new Date(startOfMonth(now, -m + 1).getTime() - DAY)); // month-end
    for (const a of accounts)
      balanceHistory.push({ date, accountExternalId: a.externalId, balanceCents: current[a.externalId] - sumFor(a.externalId, date) });
  }

  return { accounts, added, modified: [], removed: [], balanceHistory, nextCursor: null };
}

export const demoProvider: Provider = {
  id: "demo",
  async sync(_item: Item) {
    return generateDemo(new Date());
  },
};
