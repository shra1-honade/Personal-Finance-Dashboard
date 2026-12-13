# Owner profile

Preferences, goals and patterns only. **No real amounts, account numbers or balances** (the repo is public).

## Known
- Wants a self-hosted dashboard with Plaid sync and pluggable widgets.
- Wants insights in the style of Claude's personal finance help, tailored to their own transactions (see `inspiration.md`).
- Prefers detailed, conceptual and crisp explanations.
- Chose: reuse the existing public repo; Next.js + SQLite; plan + scaffold first.

## Accounts (institutions and types only)
- **Chase**: checking (assumed main account where pay lands; confirm)
- **SoFi**: savings (assumed; confirm if SoFi is also checking)
- **Capital One**: credit card
- **Amex**: credit card

## Money habits and preferences (2026-12-13)
- **Paid every two weeks**, and **saves after each paycheck** (pay yourself first). The paycheck, not the calendar month, is their natural budgeting unit.
- Wants tracking at the **lowest level**: detailed category (coffee vs. groceries vs. restaurants) and merchant, not just "Food".
- Wants to **get answers through a chat UI** ("ask my money"), not only dashboards.

## Goal (2026-12-13)
- **Save 70% of take-home pay from every paycheck.** That leaves a spending allowance of 30% per paycheck.
  - Measured as: rate = (income − spending) ÷ income per biweekly pay period, transfers excluded.
  - Stored in the local DB (`settings.savings_target`) and editable at `/settings`.

## Infer from data, don't ask (owner's instruction, 2026-12-13)
"You can figure these things from the data when you connect." Once Plaid is connected, infer these and record the *findings* (patterns, not figures) here:
- [ ] Account types per institution (is SoFi checking + savings? any Chase savings?)
- [ ] Whether cards are paid in full monthly (payment ≈ statement balance) or carry a balance
- [ ] Actual pay cadence and payday (confirm biweekly)
- [ ] Which account receives pay and which one the savings transfers go to

## To learn (ask only if the data can't tell us)
- [ ] Currency (USD assumed) and country
- [ ] Top goals (emergency fund size, debt, a purchase, investing)
- [ ] Categories they want to cut
- [ ] Do the cards get paid in full monthly (autopay), or carry a balance?
- [ ] Hosting target (laptop, home server or NAS, VPS)
