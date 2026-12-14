# Decision log

Newest first. Format: **decision**, why, alternatives considered.

### 2026-12-14: CSV import as the no-keys path to real data
Header-based column detection, not hard-coded bank formats: the exact export layouts weren't verified, so the importer finds date, description, amount (or debit/credit), balance and category by name and shows a preview before saving. Card exports that list charges as positive are auto-flipped (majority-positive rule), with a manual toggle. Row ids = hash(account, date, amount, description, occurrence #), so overlapping re-imports update instead of duplicating. Categorization order: income/payments/transfers → merchant dictionary → bank category → OTHER. When Plaid arrives, CSV and Plaid accounts for the same card will be separate items. Plan a merge or "replace CSV with Plaid" step then.

### 2026-12-14: Overrides: manual beats rules, and rules follow their rule
`override_source` = `manual` | `rule:<pattern>`. Creating a rule recategorizes matching rows except manual ones; deleting a rule restores source categories. All queries go through `EFFECTIVE_CATEGORY` / `EFFECTIVE_DETAILED` (`src/db/sql.ts`), so an override also replaces the source's detailed category.

### 2026-12-14: Insights are rule-based and paycheck-relative
Thresholds: hot category = > 1.25× the average closed paycheck and ≥ $25 over; outlier charge = > 2× the merchant median (≥ 3 prior charges) and ≥ $20 over; first-time merchant ≥ $100. "New" (merchant or subscription) needs ≥ 45–60 days of earlier history, so fresh imports don't flag everything. Fixed costs are compared with the 30% allowance per paycheck.

### 2026-12-13: Savings target is 70% of take-home pay, per paycheck
Rate = (income − spending) ÷ income per pay period, with transfers excluded. Allowance = income × 30%. Stored as a local setting (default 0.70 in `src/finance/settings.ts`), editable at `/settings`. Closed periods are hit or missed; the current period is on track while spending ≤ allowance, with "left per day" for the remaining days. The chat gets the target in its end-of-conversation system message (keeps the cached prefix stable). Open point: "saved" could instead mean *moved to savings* ÷ income. Both are shown; revisit with real data.

### 2026-12-13: Infer account facts from synced data instead of asking
Account types, card payoff behavior and payday are discoverable from Plaid data. Ask the owner only what the data can't answer.

### 2026-12-13: Chat UI uses the Messages API tool runner, with tools running locally
`/chat` → `/api/chat` → `client.beta.messages.toolRunner` (model `claude-opus-5-5`, adaptive thinking, effort `medium`, server-side refusal fallback). Tools are read-only functions over the local SQLite file: accounts, spending breakdown, transaction search, pay periods, monthly cash flow, plus a guarded `run_sql` (separate read-only connection, single SELECT, 200 rows). Why: the data stays on the owner's box, and only the tool results a question needs are sent to the API. Alternative: Managed Agents (rejected for now: it keeps session history on Anthropic's servers, which conflicts with the self-hosted privacy goal).
**Supersedes the earlier "aggregates only" rule for the chat**: answering transaction-level questions needs transaction-level tool results. Chat history lives only in the browser tab.

### 2026-12-13: Budget around the paycheck, not the month
Paydays are detected from `INCOME_WAGES` deposits (falling back to large income deposits). A pay period runs from payday to the day before the next payday. "Left over" = income − expenses; "moved to savings" = transfers landing in savings-subtype accounts. Why: the owner is paid biweekly and saves per paycheck.

### 2026-12-13: Store Plaid's detailed category (`category_detailed`)
This gives tracking at the lowest level. The top-level `category` still drives kind (income/expense/transfer). Migration `0001`.

### 2026-12-13: Context folder plus CLAUDE.md as project memory
Claude reads `context/` every session and updates it alongside the code. Why: work spans many sessions, and re-explaining context is costly. Alternative: a long DESIGN.md only (rejected: mixes stable design with fast-changing state).

### 2026-12-13: Inspiration = Claude's default personal-finance analyses, tailored
Feature list in `inspiration.md`. Insights are rule-based first; a Claude-written summary is optional and gets **aggregates only**. Why: deterministic, testable and private by default.

### 2026-12-12: Reuse the existing public repo `Personal-Finance-Dashboard`
Alternative: a new private repo (recommended for safety, but the owner chose reuse). Consequence: there's a strict rule against real financial data in the repo (see CLAUDE.md).

### 2026-12-12: Stack is Next.js + SQLite (Drizzle, better-sqlite3)
One TypeScript deployable, Server Components query the DB directly, and SQLite is plenty for one user. Alternative: FastAPI + React.

### 2026-12-12: Money and sign conventions
Integer cents; transactions in = +, out = −; balances assets +, liabilities −; Plaid's sign flipped only in the Plaid provider; `transfer` categories excluded from spending and cash flow.

### 2026-12-12: Plaid SDK v52 (new `PlaidClient`), not `plaid/legacy`
Current API; the legacy entry point is for migration only.

### 2026-12-12: Categories are Plaid personal_finance_category primaries
A well-defined taxonomy that arrives pre-labeled from Plaid. User overrides live in `category_override` and survive re-syncs.

### 2026-12-14: Visual redesign: banknote green shell, Archivo, the pay-period strip
The owner called the first UI "horrendous" and asked for the frontend-design and impeccable skills. The redesign treats the app as an Operate surface: standard controls, restraint, one memorable element. The banknote-green nav rail, cool mineral ground and Archivo with tabular figures were chosen over the generic gray-with-blue-accent look. The signature is the 14-day pay-period strip next to "$X left to spend until payday". Chart series keep the validated blue/orange slots, and status stays icon + word. Full spec in `docs/VISUAL.md`.

### 2026-12-14: First impeccable critique (27/40); fixes for P1 and P2 findings
Ran the impeccable skill's `critique` on the Overview. It was a single-context run: sub-agents weren't authorized and the skill's engine binary was blocked, so axe-core stood in for its detector. The owner chose trust and clarity first, all P1 and P2 findings, and **suggesting a reachable target** when bills make the target impossible.
- The column is now called **"Kept"**: income − spending ÷ income, which is what the target is graded on. It sits next to "Moved to savings". This answers the confusing "Saved −3% / $750 to savings" row. Open question 7 (which definition to grade on) stays open until real data is in.
- The suggested target is the most you could save (1 − fixed bills ÷ income), minus 10% of pay for everyday spending, rounded down to 5% (`src/finance/target.ts`).
- The dashboard Insights card leaves out the `paycheck-*` insights because the hero already states them; the chat still gets them.

### 2026-12-14: "Every … charge" leaves the clicked row rule-owned
Before, the clicked row was also marked manual, so deleting the rule left it behind, against the promise that deleting a rule restores the bank's category. Now only "Only this one" makes a manual choice.
