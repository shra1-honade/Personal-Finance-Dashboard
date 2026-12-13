import { Plaid, PlaidClient, PlaidEnvironment, PlaidError } from "plaid";
import type { Item } from "@/db/schema";
import { decrypt } from "@/lib/crypto";
import { toCents } from "@/lib/money";
import { kindForType, type NormalizedAccount, type NormalizedTxn, type Provider, type SyncResult } from "./types";

let client: PlaidClient | undefined;
export function plaid(): PlaidClient {
  if (!client) {
    const { PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ENV = "sandbox" } = process.env;
    if (!PLAID_CLIENT_ID || !PLAID_SECRET) throw new Error("PLAID_CLIENT_ID / PLAID_SECRET not set");
    client = new PlaidClient({
      environment: PLAID_ENV === "production" ? PlaidEnvironment.Production : PlaidEnvironment.Sandbox,
      clientId: PLAID_CLIENT_ID,
      secret: PLAID_SECRET,
      maxRetries: 2,
    });
  }
  return client;
}

/** Plaid's error_code (e.g. ITEM_LOGIN_REQUIRED), if `err` is a Plaid API error. */
export function plaidErrorCode(err: unknown): string | undefined {
  return err instanceof PlaidError ? (err.body as { error_code?: string } | undefined)?.error_code : undefined;
}

export const plaidCountryCodes = () =>
  (process.env.PLAID_COUNTRY_CODES ?? "US").split(",").map((c) => c.trim() as Plaid.CountryCode);
export const plaidProducts: Plaid.Products[] = ["transactions"];

export function normalizeAccount(a: Plaid.AccountBase): NormalizedAccount {
  const kind = kindForType(a.type);
  const raw = toCents(a.balances.current ?? 0);
  return {
    externalId: a.account_id, name: a.official_name ?? a.name, mask: a.mask ?? null, type: a.type,
    subtype: a.subtype ?? null, kind, currency: a.balances.iso_currency_code ?? "USD",
    // Plaid reports amount owed on credit/loan as positive → store negative.
    balanceCents: kind === "liability" ? -Math.abs(raw) : raw,
  };
}

export function normalizeTxn(t: Plaid.Transaction): NormalizedTxn {
  return {
    externalId: t.transaction_id, accountExternalId: t.account_id, date: String(t.date).slice(0, 10),
    // Plaid: positive = money out. App: positive = money in. Flip here and nowhere else.
    amountCents: -toCents(t.amount),
    merchant: t.merchant_name ?? null, description: t.name ?? "",
    category: t.personal_finance_category?.primary ?? "OTHER",
    categoryDetailed: t.personal_finance_category?.detailed ?? null,
    pending: t.pending,
  };
}

/** /transactions/sync cursor loop. Restarts from the saved cursor on mutation-during-pagination. */
export async function fetchSync(accessToken: string, cursor?: string | null): Promise<SyncResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const out: SyncResult = { accounts: [], added: [], modified: [], removed: [] };
    let next = cursor ?? undefined;
    try {
      let hasMore = true;
      while (hasMore) {
        const data = await plaid().transactions.sync({ access_token: accessToken, cursor: next, count: 500 });
        out.accounts = data.accounts.map(normalizeAccount);
        out.added.push(...data.added.map(normalizeTxn));
        out.modified.push(...data.modified.map(normalizeTxn));
        out.removed.push(...data.removed.map((r) => r.transaction_id));
        next = data.next_cursor;
        hasMore = data.has_more;
      }
      out.nextCursor = next;
      return out;
    } catch (err) {
      if (plaidErrorCode(err) !== "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION") throw err;
    }
  }
  throw new Error("Plaid sync kept mutating during pagination; try again later");
}

export const plaidProvider: Provider = {
  id: "plaid",
  async sync(item: Item) {
    if (!item.accessTokenEnc) throw new Error(`Item ${item.id} has no access token`);
    return fetchSync(decrypt(item.accessTokenEnc), item.cursor);
  },
};
