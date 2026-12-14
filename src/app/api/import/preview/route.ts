import { NextResponse } from "next/server";
import { previewImport } from "@/import/commit";
import { ImportBody, toRequest } from "../schema";

export async function POST(req: Request) {
  const parsed = ImportBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    const p = previewImport(toRequest(parsed.data));
    const spend = p.txns.filter((t) => t.amountCents < 0 && !/^(TRANSFER|LOAN_PAYMENTS)/.test(t.category));
    return NextResponse.json({
      guess: p.guess, flipped: p.flipped, header: p.header, count: p.txns.length, skipped: p.skipped.slice(0, 20),
      skippedCount: p.skipped.length, dateRange: p.dateRange, latestBalanceCents: p.latestBalanceCents,
      spendingCents: -spend.reduce((s, t) => s + t.amountCents, 0),
      movementCount: p.txns.filter((t) => /^(TRANSFER|LOAN_PAYMENTS|INCOME)/.test(t.category)).length,
      otherCount: p.txns.filter((t) => t.category === "OTHER").length,
      sample: p.txns.slice(0, 15).map((t) => ({ date: t.date, description: t.description, merchant: t.merchant,
        category: t.category, detailed: t.categoryDetailed, amountCents: t.amountCents })),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
