# Personal Finance Dashboard — Design

Status: **draft v0.1**. Open questions at the bottom. Living project state (progress, decisions, owner profile) is in [`context/`](../context/README.md).

## 1. Goals

- **Self-hosted, single user.** One Docker container and one SQLite file. Your data never leaves your box, except for calls to Plaid.
- **Bank sync through Plaid**, with providers you can swap. The same pipeline handles CSV import and demo data.
- **Pluggable widgets.** A dashboard is a list of widget instances. A new widget is one folder that exports one object.
- **Correct money math.** Amounts are integer cents. Signs follow one convention everywhere, and transfers never count as spending.

Non-goals for v1: multi-user or auth beyond one password, investment lot tracking, bill pay, mobile app.

## 2. Architecture

```
┌──────────── Next.js app (one process) ────────────┐
│  app/ (Server Components)   ← reads DB directly    │
│    page.tsx  → widget registry → widget.load(db)   │
│              → <widget.Component data=…/> (client) │
│  app/api/plaid/*  link-token, exchange             │
│  app/api/sync     run all providers                │
│                                                    │
│  providers/  plaid · demo · (csv)  ──► sync/ingest │
│                                         │          │
│  db/ (Drizzle + better-sqlite3)  ◄──────┘          │
└────────────────────────────────────────────────────┘
                 data/finance.db (SQLite, WAL)
```

Why Next.js + SQLite: one language and one deployable, and Server Components can query the DB without an API layer. SQLite is plenty for one person's transactions (100k rows is small). Plaid also has an official Node SDK.

## 3. Data model

| Table | Purpose | Key points |
|---|---|---|
| `items` | One connection to one institution | `provider` (`plaid`/`demo`/`csv`), **encrypted** `access_token_enc`, sync `cursor` |
| `accounts` | Checking, card, loan… | `external_id` unique per item; `kind` = `asset`/`liability`; balance in cents |
| `balance_snapshots` | Net-worth history | PK `(account_id, date)`, one row per account per day, upserted on each sync |
| `categories` | Taxonomy | Seeded from Plaid's *personal_finance_category* primaries; `kind` = `income`/`expense`/`transfer` |
| `transactions` | Ledger | `external_id` unique; `amount_cents`; `category` plus `category_override`; `category_detailed` (lowest level); `pending` |
| `dashboard_widgets` | Layout | `type`, `position`, `config` (JSON) |
| `settings` | Owner preferences | key → JSON, e.g. `savings_target` = 0.70 |
| `category_rules` | "contains X → category Y" | applied at ingest and when created; `transactions.override_source` = `manual` or `rule:<pattern>` |

### Sign conventions (the important part)

- **Transactions:** money **in is positive, money out is negative.** Plaid reports outflows as positive, so the Plaid provider flips the sign at the boundary and nowhere else.
- **Balances:** stored **signed for net worth**. Assets are positive and liabilities negative: a credit card with $500 owed is stored as `-50000`. Net worth is `SUM(balance_cents)`.
- **Transfers:** any category with `kind = 'transfer'` (card payments, moves between your own accounts, loan payments) is **left out of income, spending and cash flow**. Without this rule, paying a card bill counts as spending twice.
- **Effective category** = `COALESCE(category_override, category)`. User edits survive re-syncs.

## 4. Providers (the data-source plugin)

```ts
interface Provider {
  id: 'plaid' | 'demo' | 'csv';
  sync(item: Item): Promise<SyncResult>;   // returns normalized rows
}
interface SyncResult {
  accounts: NormalizedAccount[];
  added: NormalizedTxn[]; modified: NormalizedTxn[]; removed: string[]; // external ids
  nextCursor?: string;
}
```

`sync/ingest.ts` is the **only** writer. It upserts accounts, writes today's balance snapshot, and applies added, modified and removed transactions in one SQLite transaction. Providers stay pure translators, which makes them easy to test.

**Plaid flow:** `/link/token/create` → Plaid Link in the browser → `public_token` → `/item/public_token/exchange` → encrypt `access_token` (AES-256-GCM, key from `ENCRYPTION_KEY`) → `/transactions/sync` with a cursor loop (`has_more`) → ingest. Handle `TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION` by restarting from the saved cursor.

## 5. Widgets (the UI plugin)

```ts
interface WidgetDefinition<Config, Data> {
  type: string;  title: string;  description: string;
  size: 'sm' | 'md' | 'lg';           // grid span
  defaultConfig: Config;
  load(ctx: { db; now: Date }, config: Config): Data;   // server only
  Component: ComponentType<{ data: Data; config: Config }>; // client
}
```

- `load` runs on the server and returns **serializable** data. Widgets never touch the DB from the browser.
- To add a widget, create `src/widgets/<name>/`, export a definition, and add one line to `registry.ts`.
- v0.1 ships **Net worth** (hero number plus 12-month line), **Per paycheck** (biweekly periods: income, spending, left over, moved to savings, rate), **Spending by category** (this month; expands to detailed categories) and **Cash flow** (income vs expenses, 6 months).

Chart conventions: one axis only, fixed categorical slots (income = slot 1 blue, expenses = slot 2 orange), tooltips on every chart, and a table view as an accessibility fallback (roadmap).

## 5a. Analysis modules (`src/finance/`)

Shared by widgets and chat tools, all pure SQL + TS over the effective category:
`pay-periods` (biweekly periods, allowance, live budget), `recurring` (cadence detection, price changes), `insights` (rule-based callouts), `spending` (group by category, detailed category, merchant or account), `rules`, `settings`.

## 5c. CSV import (`src/import/`)

`csv.ts` (parse, detect columns, guess source) → `normalize.ts` (signs, stable ids, balances) → `categorize.ts` (movement → merchant dictionary → bank category) → `commit.ts` (creates a `csv` item + account, then `ingest`). UI: `/import` with preview.

## 5b. Ask (chat UI)

`/chat` → `POST /api/chat` → `src/chat/agent.ts`, which runs the SDK tool runner (`claude-opus-5-5`, adaptive thinking). The tools in `src/chat/tools.ts` are plain read-only functions over the local DB, returning dollars:

| Tool | Answers |
|---|---|
| `get_accounts` | What accounts and balances do I have? |
| `spending_breakdown` | Spending by category, detailed category, merchant or account, with drill-down |
| `search_transactions` | Find specific charges (merchant, card, amount, date) |
| `get_pay_periods` | Per-paycheck income, spending, left over, saved |
| `monthly_cash_flow` | Month-by-month income vs. spending |
| `get_insights` | What needs attention right now |
| `get_recurring_charges` | Bills and subscriptions, price changes, what's due |
| `run_sql` | Anything else: separate **read-only** SQLite connection, one SELECT, 200-row cap |

Tool results go to the Claude API only for the question asked. Chat history is kept only in the browser.

## 6. Security

- Plaid access tokens are encrypted at rest. `ENCRYPTION_KEY` (32 bytes, base64) lives only in env.
- The app is meant to run on a LAN or behind a reverse proxy. A single-password gate is on the roadmap (M2), and until then **do not expose it to the internet.**
- `.env` and `data/` are git-ignored.

## 7. Roadmap

| Milestone | Scope |
|---|---|
| **M0 (this PR)** | Scaffold, schema, demo provider + seed, ingest, 3 widgets, transactions page, Plaid routes (untested against sandbox) |
| **M1** | Verify Plaid sandbox end to end; scheduled sync (daily); re-auth (`ITEM_LOGIN_REQUIRED`) banner |
| **M1.5** | **Insights** (see `context/inspiration.md`): savings rate, recurring-charge audit, unusual-spending callouts |
| **M2** | Password gate; category override UI; rules (“merchant contains X → category Y”) |
| **M3** | Budgets widget + table; CSV/OFX import provider |
| **M4** | Drag-and-drop dashboard layout; recurring/subscription detection; Docker image published |

## 8. Open questions

1. **Plaid environment.** Sandbox only for now, or are you approved for Production? (Real banks need Production. Development was retired.)
2. **Currency.** Single currency (USD) or multi-currency? This changes the net-worth math.
3. **Investments.** Track balances only, or holdings too (`/investments/holdings/get`)?
4. **Hosting target.** Home server or NAS, a VPS, or just your laptop? This decides the auth priority.
5. **Which widgets matter most to you** after these three (budgets, subscriptions, savings rate, goals)?
