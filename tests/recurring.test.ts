import { beforeAll, describe, expect, it } from "vitest";
import { openDb, type DB } from "@/db/client";
import { items } from "@/db/schema";
import { ingest } from "@/sync/ingest";
import { generateDemo } from "@/providers/demo";
import { detectRecurring } from "@/finance/recurring";
import type { SyncResult } from "@/providers/types";

const now = new Date("2026-12-14T12:00:00Z");

describe("detectRecurring on demo data", () => {
  let db: DB;
  beforeAll(() => {
    db = openDb(":memory:");
    const item = db.insert(items).values({ provider: "demo", externalId: "d", institutionName: "D" }).returning().get();
    ingest(db, item, generateDemo(now), now);
  });

  it("finds bills and subscriptions, not irregular spending", () => {
    const names = detectRecurring(db, now).map((r) => r.merchant);
    expect(names).toEqual(expect.arrayContaining(["Maple Apartments", "Comcast", "PG&E", "Netflix", "Spotify", "Planet Fitness", "Headspace"]));
    for (const irregular of ["Blue Bottle Coffee", "Trader Joe's", "Amazon", "DoorDash"]) expect(names).not.toContain(irregular);
  });

  it("flags price changes, new subscriptions and variable bills", () => {
    const by = Object.fromEntries(detectRecurring(db, now).map((r) => [r.merchant, r]));
    expect(by["Netflix"].priceChange).toMatchObject({ fromCents: 1549, toCents: 1799 });
    expect(by["Spotify"].priceChange).toBeNull();
    expect(by["Headspace"].isNew).toBe(true);
    expect(by["Spotify"].isNew).toBe(false);
    expect(by["PG&E"].variable).toBe(true);
    expect(by["PG&E"].priceChange).toBeNull();
    expect(by["Maple Apartments"].kind).toBe("bill");
    expect(by["Netflix"]).toMatchObject({ kind: "subscription", cadence: "monthly", account: "Capital One Card", nextDate: "2027-01-07" });
  });
});

describe("detectRecurring edge cases", () => {
  const mk = (dates: string[], cents: number, merchant = "Gym") => {
    const db = openDb(":memory:");
    const item = db.insert(items).values({ provider: "demo", externalId: "x", institutionName: "X" }).returning().get();
    const r: SyncResult = {
      accounts: [{ externalId: "a", name: "Card", type: "credit", kind: "liability", currency: "USD", balanceCents: 0 }],
      added: dates.map((date, i) => ({ externalId: `t${i}`, accountExternalId: "a", date, amountCents: -cents, merchant,
                                       description: merchant, category: "PERSONAL_CARE", pending: false })),
      modified: [], removed: [],
    };
    ingest(db, item, r, now);
    return detectRecurring(db, now);
  };

  it("needs at least 3 charges", () => expect(mk(["2026-10-01", "2026-11-01"], 1000)).toHaveLength(0));
  it("detects weekly", () => expect(mk(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"], 500)[0].cadence).toBe("weekly"));
  it("marks a cancelled subscription inactive", () => {
    const [r] = mk(["2026-05-01", "2026-06-01", "2026-07-01", "2026-08-01"], 999);
    expect(r.active).toBe(false);
  });
});
