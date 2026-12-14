import { beforeAll, describe, expect, it } from "vitest";
import { openDb, type DB } from "@/db/client";
import { items } from "@/db/schema";
import { ingest } from "@/sync/ingest";
import { generateDemo } from "@/providers/demo";
import { checkTarget, EVERYDAY_BUFFER } from "@/finance/target";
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
    expect(fixed.title).toBe("70% isn't reachable with your current bills");
    expect(fixed.detail).toMatch(/most you could save is about \d+%/);
    expect(fixed.href).toBe("/settings#target");
  });

  it("suggests a reachable target below the most fixed bills allow", () => {
    const t = checkTarget(db, now)!;
    expect(t.reachable).toBe(false);
    expect(t.maxTarget).toBeGreaterThan(0.3);
    expect(t.maxTarget).toBeLessThan(0.7);
    expect(t.suggested).toBeLessThanOrEqual(t.maxTarget - EVERYDAY_BUFFER + 1e-9);
    expect(Math.round(t.suggested * 100) % 5).toBe(0);
  });

  it("follows the target: a lower target removes the fixed-costs alert", () => {
    setSavingsTarget(db, 0.2);
    const fixed = computeInsights(db, now).find((i) => i.id === "fixed-costs");
    expect(fixed?.severity).not.toBe("alert");
    setSavingsTarget(db, 0.7);
  });
});
