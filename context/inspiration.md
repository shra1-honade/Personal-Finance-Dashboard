# Inspiration: Claude's default personal finance help, tailored

When someone shares their finances with Claude, Claude typically delivers the analyses below. We rebuild each one as a **live widget or insight over the owner's own transactions**, tuned to their goals in `user-profile.md` instead of generic advice.

> Note (2026-12-13): no specific Claude "personal finance" template or skill was found on the account. This list reflects Claude's default behavior. If the owner had a specific Claude feature or artifact in mind, link it here and reconcile.

Status: ✅ built · 🟡 partial · ⬜ planned · ❌ dropped

| # | What Claude does by default | Our tailored version | Data needed | Status |
|---|---|---|---|---|
| 1 | Categorized spending breakdown | *Spending this month* widget; categories from Plaid, user overrides stick | transactions | ✅ |
| 2 | Income vs. expenses, "are you saving?" | *Cash flow* widget, monthly net; transfers excluded so card payments don't double-count | transactions | ✅ |
| 3 | Net worth snapshot | *Net worth* widget with 12-month history | balances | ✅ |
| 4 | Budget framework (e.g. 50/30/20 needs/wants/savings) | Map categories → needs/wants/savings and show the owner's actual split vs. their **chosen** target (not always 50/30/20) | categories + mapping | ⬜ |
| 5 | Savings rate | **Per paycheck** (biweekly) against the owner's **70% target**: allowance (30% of pay), left per day, hit or missed per period. *Per paycheck* widget + `get_pay_periods` chat tool | transactions + target | ✅ |
| 6 | Subscription / recurring-charge audit | *Recurring charges* widget + `get_recurring_charges`: cadence detection (weekly to yearly), monthly cost, next date, price increases, new and stopped charges | transactions | ✅ |
| 7 | "Unusual spending" callouts | *Insights* card + `get_insights`: detailed categories running hot vs. the usual **paycheck**, charges >2× the merchant norm, big first-time merchants, paycheck pace projection, fixed costs vs. the 30% allowance | transactions | ✅ |
| 8 | Emergency fund check (3–6 months of expenses) | Liquid savings ÷ average monthly *essential* expenses = months of runway | balances + #4 mapping | ⬜ |
| 9 | Debt payoff plan (avalanche vs. snowball) | Order liabilities by APR or by balance; show payoff dates and interest saved | Plaid Liabilities product (APR) | ⬜ |
| 10 | Goal planning ("save $X by date") | Per-paycheck rate goal ✅ (70%). Still planned: dollar goals with a date | user input | 🟡 |
| 11 | Plain-English answers + actionable tips | **Ask page (chat UI)** with local read-only tools, plus the proactive *Insights* card | all of the above | ✅ (chat needs a key to run) |
| 13 | "Where did it go?" at any depth | Spending widget expands each category to its detailed categories; chat groups by detailed category or merchant | Plaid PFC detailed | ✅ |
| 12 | Merchant cleanup and recategorizing | Plaid `merchant_name`; CSV imports use a merchant dictionary and name cleanup; inline category editing with "all from this merchant" rules | transactions | ✅ |

## Tailoring principles
- **The owner's baseline, not a textbook's.** Compare to their own trailing averages and *their* targets.
- **Specific, actionable, in dollars.** "Dining is $180 above your 3-month average, mostly 6 food-delivery orders", not "consider cutting back".
- **Explain the why.** Every insight links to the transactions behind it.
- **Respect transfers.** Card payments and moves between accounts are never "spending".
