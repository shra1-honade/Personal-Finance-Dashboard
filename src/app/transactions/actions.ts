"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { deleteRule, setTransactionCategory, upsertRule } from "@/finance/rules";

export async function recategorize(input: { id: number; category: string; merchantPattern?: string }) {
  const db = getDb();
  let changed = 1;
  if (input.merchantPattern) changed = upsertRule(db, input.merchantPattern, input.category);
  // The edited row is a manual choice either way, so it beats any rule.
  setTransactionCategory(db, input.id, input.category);
  revalidatePath("/", "layout");
  return { changed };
}

export async function removeRule(id: number) {
  deleteRule(getDb(), id);
  revalidatePath("/", "layout");
}
