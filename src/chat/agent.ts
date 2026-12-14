import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import type { DB } from "@/db/client";
import { isoDate } from "@/lib/dates";
import { getSavingsTarget } from "@/finance/settings";
import {
  getAccounts, getInsights, getPayPeriods, getRecurringCharges, monthlyCashFlow, runReadOnlySql, searchTransactions, spendingBreakdown,
} from "./tools";

export const CHAT_MODEL = "claude-opus-5-5";

const SYSTEM = `You are the owner's personal finance assistant inside their self-hosted dashboard.
You answer questions about THEIR money using the tools, which read their synced bank and card data.

How the data works:
- Amounts are in US dollars. Transactions: money in is positive, money out is negative.
- Balances: assets positive, credit cards and loans negative (amount owed).
- Categories have a kind: income, expense, or transfer. Transfers (card payments, moves between
  their own accounts, savings transfers) are NOT spending. Never count them as spending or income.
- Every transaction has a top-level category and, usually, a detailed category
  (e.g. FOOD_AND_DRINK → FOOD_AND_DRINK_COFFEE). The owner wants tracking at the lowest level:
  when they ask "where did my money go", break it down to detailed category and merchant.
- The owner is paid every two weeks and saves after each paycheck. "Pay period" = payday to the day
  before the next payday; use get_pay_periods for paycheck-level questions.
- The owner's goal is a savings TARGET (a % of take-home pay per paycheck, given at the end of the
  conversation). Allowance = income × (1 − target) is what they can spend and still hit it.
  Frame spending advice against that allowance: what's left, per day, and which detailed
  categories/merchants would close a gap. Be honest when the target is out of reach for a period
  (e.g. rent lands in it) and suggest how to look at it across two paychecks.

How to answer:
- Always ground answers in tool results; never invent numbers. If data is missing, say so.
- Lead with the direct answer (a number or a yes/no), then a short breakdown, then at most
  2–3 specific, actionable suggestions tied to their own numbers (compare against their own
  history, not generic rules of thumb, unless they ask).
- Use run_sql only when the purpose-built tools can't answer.
- Keep it concise. Use short markdown lists or a small table when it helps.`;

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
const json = (v: unknown) => JSON.stringify(v);

export function financeTools(db: DB, dbFile: string, now: Date) {
  return [
    betaZodTool({
      name: "get_accounts",
      description: "List all accounts (checking, savings, credit cards…) with institution and current balance.",
      inputSchema: z.object({}),
      run: () => json(getAccounts(db)),
    }),
    betaZodTool({
      name: "spending_breakdown",
      description: "Total spending between two dates (inclusive), grouped by category, detailed category, merchant or account. Transfers excluded. Optionally filter to one category (slug, name or detailed slug) to drill down.",
      inputSchema: z.object({
        from: DATE, to: DATE,
        group_by: z.enum(["category", "category_detailed", "merchant", "account"]),
        category: z.string().optional().describe("e.g. FOOD_AND_DRINK, 'Food & drink', or FOOD_AND_DRINK_COFFEE"),
        limit: z.number().int().min(1).max(100).optional(),
      }),
      run: (a) => json(spendingBreakdown(db, a)),
    }),
    betaZodTool({
      name: "search_transactions",
      description: "Find individual transactions by date range, merchant/description text, category, account, amount range or direction. Newest first.",
      inputSchema: z.object({
        from: DATE.optional(), to: DATE.optional(),
        text: z.string().optional().describe("Substring of merchant or description, e.g. 'doordash'"),
        category: z.string().optional(), account: z.string().optional().describe("Substring of account name, e.g. 'Amex'"),
        min_amount: z.number().optional().describe("Absolute dollars"), max_amount: z.number().optional(),
        direction: z.enum(["in", "out"]).optional(),
        limit: z.number().int().min(1).max(200).optional(),
      }),
      run: (a) => json(searchTransactions(db, a)),
    }),
    betaZodTool({
      name: "get_pay_periods",
      description: "Savings target, the live budget for the current pay period (allowance, spent, remaining, per day), and the most recent biweekly pay periods: income, spending, allowance, left over, moved to savings, savings rate and whether each met the target.",
      inputSchema: z.object({ count: z.number().int().min(1).max(26).optional() }),
      run: (a) => json(getPayPeriods(db, now, a.count ?? 6)),
    }),
    betaZodTool({
      name: "get_insights",
      description: "The dashboard's current insights: paycheck pace vs. allowance, detailed categories running hot vs. the usual paycheck, unusual or first-time charges, subscription price increases and new subscriptions, fixed costs vs. allowance, savings streak. Good starting point for 'how am I doing?'.",
      inputSchema: z.object({}),
      run: () => json(getInsights(db, now)),
    }),
    betaZodTool({
      name: "get_recurring_charges",
      description: "Bills and subscriptions detected from transaction history: cadence, amount, monthly cost, next expected date, account, price changes, newly started and stopped ones.",
      inputSchema: z.object({}),
      run: () => json(getRecurringCharges(db, now)),
    }),
    betaZodTool({
      name: "monthly_cash_flow",
      description: "Income, spending and left-over per calendar month for the last N months (transfers excluded).",
      inputSchema: z.object({ months: z.number().int().min(1).max(24).optional() }),
      run: (a) => json(monthlyCashFlow(db, now, a.months ?? 6)),
    }),
    betaZodTool({
      name: "run_sql",
      description: `Read-only SQLite SELECT for questions the other tools can't answer. Tables:
accounts(id, name, type, subtype, kind 'asset'|'liability', balance_cents, hidden)
transactions(id, account_id, date 'YYYY-MM-DD', amount_cents [in +, out −], merchant, description,
  category, category_override, category_detailed, pending)
categories(slug, name, kind 'income'|'expense'|'transfer')
balance_snapshots(account_id, date, balance_cents)
Effective category = COALESCE(category_override, category). Amounts are CENTS here.`,
      inputSchema: z.object({ query: z.string() }),
      run: (a) => json(runReadOnlySql(dbFile, a.query)),
    }),
  ];
}

export interface ChatTurn { role: "user" | "assistant"; content: string }

/** One chat turn: runs the tool loop locally (tools read the local DB) and returns the final text. */
export async function answer(db: DB, dbFile: string, history: ChatTurn[], now = new Date()) {
  const client = new Anthropic();
  const toolsUsed: string[] = [];
  const runner = client.beta.messages.toolRunner({
    model: CHAT_MODEL,
    max_tokens: 16000,
    max_iterations: 12,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    tools: financeTools(db, dbFile, now),
    messages: [
      ...history.map((t) => ({ role: t.role, content: t.content })),
      // Today's date goes last so the system prompt + tools stay a stable, cacheable prefix.
      { role: "system" as const,
        content: `Today is ${isoDate(now)}. Savings target: ${Math.round(getSavingsTarget(db) * 100)}% of take-home pay per paycheck.` },
    ],
  });
  for await (const message of runner) {
    for (const b of message.content) if (b.type === "tool_use") toolsUsed.push(b.name);
  }
  const final = await runner.done();
  if (final.stop_reason === "refusal") return { text: "Sorry, I can't help with that request.", toolsUsed };
  const text = final.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  return { text: text || "I couldn't produce an answer. Try rephrasing.", toolsUsed };
}
