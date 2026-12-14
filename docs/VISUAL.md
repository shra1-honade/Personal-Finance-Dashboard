# Visual design

Redesigned 2026-12-14 using Anthropic's *frontend-design* skill and the *impeccable* skill (Operate mode: a working tool, where precision and restraint are the ambition).

## The job of the screen
Answer one question on every visit: **how much can I still spend this paycheck and keep my savings target?** Everything else supports that.

## Tokens (`src/app/globals.css`)
| Role | Light | Dark |
|---|---|---|
| Ground | `#edf1ee` cool mineral | `#0c1411` |
| Panel | `#ffffff` | `#131e19` |
| Ink | `#13241d` green-black | `#e6eee9` |
| Muted text | `#56665e` (≥ 4.5:1 on panel and ground) | `#9aaca3` |
| Rail (nav shell) | `#0e3a2b` banknote green | `#0a271d` |
| Accent (primary actions, selection) | `#17694a` | `#48b083` |
| Good / warn / bad | `#17734a` / `#9a5700` / `#c0352b` | `#55c792` / `#e6a640` / `#f07a6f` |
| Series 1 / 2 (income / spending) | `#257de0` / `#f47230` | `#338ced` / `#e76624` |

Tokens are exposed as Tailwind colors (`bg-panel`, `text-muted`, `border-line`, `bg-series-2` …) through `@theme inline`; light and dark follow the OS setting.

## Type
One family: **Archivo** (variable, width axis) via `next/font`. Body is 15px; tabular figures (`.num`) wherever money or dates sit in columns. The single display treatment (`.display`: narrower width, weight 650) is reserved for the main amount in a panel.

## Layout
- Left rail in banknote green with the five destinations plus Sync and Connect. Below `lg` the destinations become a five-tab bar along the bottom (thumb reach, 56px targets) and the top bar keeps only the name plus icon buttons for Sync and Connect.
- Overview: full-width widgets get their own row; `md` widgets stack in a left column (2/3) and `sm` widgets in a right column (1/3), so neither column stretches the other.
- Panels: 1px line border, 12px radius, no shadow. Sentence-case headings, no eyebrow labels, no ALL CAPS.

## Signature move
The **pay-period strip** on *This paycheck*: the open period drawn as fourteen day-columns with what you spent each day, a dashed even-pace line through the allowance, outlined empty slots for days still ahead, and today marked. Beside it is one sentence with the amount left to spend before payday (or how far over you are).

## Interaction details
- The day strip is a row of buttons (arrow keys, Home and End move between days); a live readout above it shows the selected day's amount against the even pace.
- Under the headline, "Where it went" / "Biggest so far" lists the top three detailed categories this paycheck, each linking to its filtered transactions.
- When recurring bills make the target unreachable, the paycheck panel and Settings say so once and offer a reachable target (most you could save, minus 10% of pay for everyday spending, rounded down to 5%).
- Scrollable tables are focusable regions; touch targets are at least 44px below `sm`.

## Links
- `link`: actions ("Review target", "Show 3 more"), in the accent color.
- `dataLink`: text that is data and filters something (a merchant name), in ink.
- Both underline on hover. Standalone footer links use `linkAction` (44px tap target on phones).
- Explanations of how numbers are calculated go in a `Definitions` disclosure, not footnotes.

## Rules kept
- Status is always icon + word (lucide icons); color only reinforces it.
- Charts: one axis, validated series slots, no entry animation (motion only answers an action, 150 ms).
- Every list has an empty state that says what to do; errors say what happened and how to recover.
- Visible focus ring, `prefers-reduced-motion` respected, works down to 390px.
