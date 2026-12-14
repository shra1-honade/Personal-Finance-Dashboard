import { beforeAll, describe, expect, it } from "vitest";
import { openDb, type DB } from "@/db/client";
import { items } from "@/db/schema";
import { ingest } from "@/sync/ingest";
import { generateDemo } from "@/providers/demo";
import { computeInsights } from "@/finance/insights";
import { setSavingsTarget } from "@/finance/settings";

const now = new Date("2026-12-14T12:00:00Z");
let db: DB;
beforeAll(() => {
  db = openDb(":memory:");
  const item = db.insert(items).values({ provider: "demo", externalId: "d", institutionName: "D" }).returning().get();
  ingest(db, item, generateDemo(now), now);
});

describe("insights on demo data", () => {
  it("catches the planted anomalies", () => {
    const ids = computeInsights(db, now).map((i) => i.id);
    expect(ids).toContain("price-Netflix");
    expect(ids).toContain("newsub-Headspace");
    expect(ids.some((i) => i.startsWith("outlier-DoorDash"))).toBe(true);
    expect(ids.some((i) => i.startsWith("first-Apple Store"))).toBe(true);
  });

  it("never flags normal spending as unusual", () => {
    const ids = computeInsights(db, now).map((i) => i.id);
    expect(ids.some((i) => /outlier-(Netflix|Spotify|Blue Bottle|Trader)/.test(i))).toBe(false);
  });

  it("sorts by severity and reports fixed costs against the 70% allowance", () => {
    const all = computeInsights(db, now);
    const rank = { alert: 0, warning: 1, info: 2, good: 3 } as const;
    expect(all.map((i) => rank[i.severity])).toEqual([...all.map((i) => rank[i.severity])].sort());
    const fixed = all.find((i) => i.id === "fixed-costs")!;
    expect(fixed.title).toMatch(/of your 30% allowance/);
  });

  it("follows the target: a lower target removes the fixed-costs alert", () => {
    setSavingsTarget(db, 0.2);
    const fixed = computeInsights(db, now).find((i) => i.id === "fixed-costs");
    expect(fixed?.severity).not.toBe("alert");
    setSavingsTarget(db, 0.7);
  });
});
