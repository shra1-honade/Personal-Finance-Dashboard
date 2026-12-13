# Progress

_Last updated: 2026-12-13_

## Done
- **2026-12-12 · M0 scaffold**: schema and migration, atomic ingest, demo provider (12 months), Plaid provider (untested), widgets (net worth, spending by category, cash flow), transactions page, 18 tests, Docker, CI. Branch `ccr-565f3527-4qvw2d`.
- **2026-12-13 · Context system**: `context/` folder plus CLAUDE.md read and update rules; inspiration feature map.

## In progress
- Nothing.

## Next (proposed order)
1. **M1: Verify Plaid in sandbox end to end** (needs the owner's Plaid sandbox keys), plus daily scheduled sync.
2. **Insights engine (inspiration #5, #6, #7)**: savings rate, recurring-charge detection, unusual-spending callouts, as an *Insights* widget. Pure SQL and TS, testable on demo data.
3. **Budget split (#4)**: needs/wants/savings mapping, with the target chosen by the owner.
4. Category override UI and merchant rules (#12).
5. Password gate (M2).

## Open questions (move answers to decisions.md or user-profile.md)
1. Plaid: sandbox only, or approved for Production?
2. Single currency (USD) or multi-currency?
3. Investments: balances only, or holdings?
4. Hosting target?
5. Which inspiration items matter most? (see `inspiration.md`)
6. Was the inspiration a specific Claude feature or artifact? If so, link it.

## Known gaps
- Plaid flow not run against the sandbox (no keys; plaid.com is blocked in the cloud sandbox).
- No auth yet; don't expose the app publicly.
- Cash-flow legend lists Expenses before Income (Recharts sorting); cosmetic.
