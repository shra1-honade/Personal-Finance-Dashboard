# Progress

_Last updated: 2026-12-14 (session 6)_

## Done
- **2026-12-12 · M0 scaffold**: schema and migration, atomic ingest, demo provider (12 months), Plaid provider (untested), widgets (net worth, spending by category, cash flow), transactions page, 18 tests, Docker, CI. Branch `ccr-565f3527-4qvw2d`.
- **2026-12-13 · Context system**: `context/` folder plus CLAUDE.md read and update rules; inspiration feature map.

- **2026-12-13 · Tailored to the owner**: detailed categories (`category_detailed` + drill-down), *Per paycheck* widget (biweekly periods, moved to savings, savings rate, pace vs. average), **Ask page** (chat with Claude over local read-only tools), demo data reshaped to Chase / SoFi / Capital One / Amex with biweekly pay and per-paycheck savings. 24 tests.

- **2026-12-13 · 70% savings target**: `settings` table (migration 0002), `/settings` page, *Per paycheck* widget shows allowance left, per-day budget, hit or missed per period and an allowance marker; chat knows the target and gets a live budget. 28 tests.

- **2026-12-14 · No-keys feature batch**: recurring charges and subscription audit; Insights card (rule-based, paycheck-relative); inline category editing + merchant rules + transaction filters; **CSV import** (Chase / SoFi / Capital One / Amex / generic) with preview, auto sign-flip, dedupe, "remove demo data". New chat tools: `get_insights`, `get_recurring_charges`. 58 tests.

- **2026-12-14 · UI redesign** (frontend-design + impeccable skills): new tokens and Archivo type, green nav rail (top bar on mobile), shared UI primitives (`src/components/ui.tsx`), lucide icons in place of unicode glyphs, *This paycheck* hero with the 14-day spending strip (`dailySpending` in `pay-periods.ts`), two-column overview bands, and restyled Transactions, Ask, Import and Settings. Spec: `docs/VISUAL.md`.

## In progress
- Nothing.

## Next (proposed order)
0. **Owner: import real CSVs** from Chase, SoFi, Capital One and Amex (`/import`), then remove the demo data. Check the categories in the preview and fix the misses with rules. Then tune the merchant dictionary and rules from what real exports look like.
1. **Try the Ask page with real Claude credentials** (`ant auth login` or `ANTHROPIC_API_KEY`); tune the system prompt from real questions. Consider streaming responses.
2. **M1: Verify Plaid in sandbox end to end** (owner's Plaid sandbox keys), connecting Chase, SoFi, Capital One and Amex, plus daily scheduled sync.
3. **On first Plaid sync, infer the profile** (account types, card payoff behavior, payday, savings destination). Show the findings in the app and record the patterns in `user-profile.md`.
4. **Subscription audit (#6)** and **unusual-spending callouts (#7)**, as chat tools and an Insights card.
5. Category override UI and merchant rules (#12); password gate (M2).

## Open questions (move answers to decisions.md or user-profile.md)
1. Plaid: sandbox only, or approved for Production?
2. Single currency (USD) or multi-currency?
3. Investments: balances only, or holdings?
4. Hosting target?
5. Which inspiration items matter most? (see `inspiration.md`)
6. Was the inspiration a specific Claude feature or artifact? If so, link it.
7. Is "saved" = income − spending (current) or = moved to savings ÷ income? Check against real data.

## Known gaps
- CSV formats were inferred, not verified against real exports. Detection is header-based, so check the preview on first import.
- CSV-imported and (future) Plaid-synced copies of the same account would double count. Needs a merge step at M1.
- Plaid flow not run against the sandbox (no keys; plaid.com is blocked in the cloud sandbox).
- No auth yet; don't expose the app publicly.
- Ask page not yet exercised against the live Claude API (no credentials in the cloud sandbox). The tools are unit-tested; the missing-credentials path is verified.
- Chat replies arrive in one piece (no streaming yet).
