# Personal Finance Dashboard

A self-hosted personal finance dashboard with Plaid and pluggable widgets.

- **Your data, your box.** One container and one SQLite file.
- **Bank sync through Plaid**, behind a provider interface (demo and CSV are providers too).
- **Pluggable widgets.** Each one is a folder with a server-side `load()` and a client `Component`.
- **Ask your money.** A chat page where Claude answers from your own transactions, down to the merchant.
- **Import CSVs today.** Chase, SoFi, Capital One, Amex or any bank export, with preview and no duplicates.
- **Insights + subscriptions.** Unusual spending, price increases, new subscriptions, fixed costs vs. your allowance.
- **Paycheck-first.** Biweekly pay periods: what came in, what went out, what you saved.
- **Money math you can trust.** Integer cents, one sign convention, and transfers never count as spending.

![Dashboard](docs/dashboard.png)

## Quick start

```bash
npm install
cp .env.example .env          # set ENCRYPTION_KEY (openssl rand -base64 32), Plaid keys optional
npm run seed                  # 12 months of demo data
npm run dev                   # http://localhost:3000
```

To use **Ask**, run `ant auth login` once (or set `ANTHROPIC_API_KEY` in `.env`). Tools run locally, and only the results a question needs are sent to Claude.

To connect a real bank, set `PLAID_CLIENT_ID` and `PLAID_SECRET` (`PLAID_ENV=sandbox` to start), then click **Connect bank**.
In sandbox, log in with `user_good` / `pass_good`.

### Docker

```bash
docker compose up -d --build   # migrations run automatically on first request
```

The database lives in `./data`. For demo data in Docker, run `npm run seed` on the host first, since it writes `./data/finance.db`.

## Writing a widget

```ts
// src/widgets/savings-rate/index.ts
export default defineWidget({
  type: "savings-rate", title: "Savings rate", description: "…", size: "sm",
  defaultConfig: { months: 3 },
  load: ({ db, now }, cfg) => ({ rate: 0.23 }),  // server; return serializable data
  Component: SavingsRateView,                     // "use client" component
});
```

Then add it to `src/widgets/registry.ts`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Vitest: money, crypto, ingest, sign conventions, widget queries |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |
| `npm run seed` | Load demo data |

See [docs/DESIGN.md](docs/DESIGN.md) for architecture, the data model, the roadmap and open questions.

> ⚠️ There's no login yet (roadmap M2). Run it on your LAN or behind an authenticating reverse proxy, not on the open internet.
