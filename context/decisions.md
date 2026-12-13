# Decision log

Newest first. Format: **decision**, why, alternatives considered.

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
