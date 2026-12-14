# Project

**One-liner:** a self-hosted dashboard that does what Claude does when you hand it your bank statements (categorize, spot patterns, flag issues, suggest what to change), but continuously, on your own synced transactions, on your own machine.

## Why
- Asking Claude about finances means exporting statements and re-explaining context every time. This app keeps the data synced, and its insights remember the owner's goals.
- Self-hosted: bank data never leaves the owner's box (except calls to Plaid, and optionally to Claude for narrative insights; see decisions).

## Scope (v1)
- Plaid bank sync, plus **CSV import** (works today, no keys)
- Dashboard of pluggable widgets
- **Ask (chat UI)**: questions answered by Claude from the owner's own data, via local read-only tools
- **Paycheck-centric** budgeting (biweekly pay, saving after each paycheck)
- **Insights**: Claude-style observations and recommendations computed from the owner's transactions (see `inspiration.md`)
- Single user, LAN or reverse-proxy deployment

## Out of scope (v1)
Multi-user, bill pay, investment lot tracking, mobile app.

## Status
M0 scaffold is done (see `progress.md`). Stack: Next.js 16 + SQLite (Drizzle) + Plaid SDK v52 + Recharts.
