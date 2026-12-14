# CLAUDE.md

## Start of EVERY session: read the context first

Before doing anything else, read every file in `context/` in this order:

1. `context/README.md`: index and rules for maintaining the context
2. `context/project.md`: what we're building and why, and current status
3. `context/inspiration.md`: the Claude-style personal finance features we're adapting
4. `context/user-profile.md`: the owner's use case, preferences and goals
5. `context/decisions.md`: decisions already made (don't re-litigate them)
6. `context/progress.md`: what's done, what's in flight, what's next

Then read `docs/DESIGN.md` if the task touches architecture, data or widgets.
Read `docs/VISUAL.md` before changing any UI: tokens, type, layout and the rules every screen keeps.

## As we work: keep the context current

The context folder is the project's memory across sessions. **Update it in the same commit as the work it describes**:

| When… | Update |
|---|---|
| A feature, fix or milestone lands | `progress.md` (move it to Done, add the date, set the next step) |
| We choose between options | `decisions.md` (add a dated entry: decision, why, alternatives) |
| The owner states a preference, goal, bank, habit | `user-profile.md` |
| An inspiration idea is built, changed or dropped | `inspiration.md` (update its status column) |
| Scope or direction changes | `project.md` |
| An open question gets answered | Move it from the open-questions list to `decisions.md` |

Keep entries short and factual. Rewrite stale lines instead of only appending.

## 🔒 Privacy: this repository is PUBLIC

Never write real financial data into the repo, context included: no account numbers, balances, amounts, merchant history, employer, salary or access tokens. `user-profile.md` holds *preferences and patterns* ("paid twice a month", "wants to cut dining out"), never figures. Real data lives only in the git-ignored `data/` folder and `.env`.

## Project conventions (details in docs/DESIGN.md)

- Money is **integer cents**. Transactions: **in = positive, out = negative**. Balances: **assets positive, liabilities negative**.
- Plaid's sign is flipped in `src/providers/plaid.ts` and **nowhere else**.
- Categories with `kind = 'transfer'` are excluded from income, spending and cash flow.
- Query categories through `EFFECTIVE_CATEGORY` / `EFFECTIVE_DETAILED` from `src/db/sql.ts`, never the raw columns, so user overrides and rules win.
- `src/sync/ingest.ts` is the only writer for provider data.
- Widgets: server `load()` returns serializable data, and a `"use client"` `Component` renders it. Register new widgets in `src/widgets/registry.ts`.
- Chat tools live in `src/chat/tools.ts` as plain, read-only, unit-tested functions that return dollars. Wrap new ones in `src/chat/agent.ts`.
- Pay-period logic is in `src/finance/pay-periods.ts`; spending grouping is in `src/finance/spending.ts`. Widgets and chat share these.
- Plaid SDK is **v52+** (`PlaidClient`, `client.transactions.sync(...)`), not the legacy `PlaidApi`.
- Before committing, run `npm run typecheck && npm test`. After a schema change, run `npm run db:generate`.
