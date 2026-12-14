import { z } from "zod";

export const ImportBody = z.object({
  text: z.string().min(1).max(20_000_000),
  institution: z.string().trim().min(1).max(60),
  accountName: z.string().trim().min(1).max(80),
  accountType: z.enum(["checking", "savings", "credit"]),
  flip: z.boolean().optional(),
  /** Dollars as typed: bank balance, or for cards the amount owed (positive). */
  currentBalance: z.number().finite().nullable().optional(),
});
export type ImportBodyT = z.infer<typeof ImportBody>;

/** UI dollars → app convention cents (cards: owed → negative). */
export function toRequest(b: ImportBodyT) {
  const cents = b.currentBalance == null ? null : Math.round(b.currentBalance * 100);
  return { ...b, currentBalanceCents: cents === null ? null : b.accountType === "credit" ? -Math.abs(cents) : cents };
}
