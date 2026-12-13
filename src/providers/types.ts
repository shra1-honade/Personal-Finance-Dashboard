import type { Item } from "@/db/schema";

/** Provider output, already normalized to the app's sign conventions. */
export interface NormalizedAccount {
  externalId: string;
  name: string;
  mask?: string | null;
  type: string;
  subtype?: string | null;
  kind: "asset" | "liability";
  currency: string;
  /** Signed: assets positive, liabilities negative. */
  balanceCents: number;
}

export interface NormalizedTxn {
  externalId: string;
  accountExternalId: string;
  date: string;          // YYYY-MM-DD
  /** Money in positive, money out negative. */
  amountCents: number;
  merchant?: string | null;
  description: string;
  category: string;      // category slug; unknown values fall back to OTHER
  categoryDetailed?: string | null; // e.g. FOOD_AND_DRINK_COFFEE
  pending: boolean;
}

export interface SyncResult {
  accounts: NormalizedAccount[];
  added: NormalizedTxn[];
  modified: NormalizedTxn[];
  removed: string[];     // transaction external ids
  nextCursor?: string | null;
  /** Optional balance history (date -> account externalId -> cents), e.g. demo backfill. */
  balanceHistory?: { date: string; accountExternalId: string; balanceCents: number }[];
}

export interface Provider {
  id: Item["provider"];
  sync(item: Item): Promise<SyncResult>;
}

/** Liabilities (credit, loan) are stored negative so net worth = SUM(balances). */
export function kindForType(type: string): "asset" | "liability" {
  return type === "credit" || type === "loan" ? "liability" : "asset";
}
