"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { applyCategoryChoice, deleteRule } from "@/finance/rules";

export async function recategorize(input: { id: number; category: string; merchantPattern?: string }) {
  const changed = applyCategoryChoice(getDb(), input);
  revalidatePath("/", "layout");
  return { changed };
}

export async function removeRule(id: number) {
  deleteRule(getDb(), id);
  revalidatePath("/", "layout");
}
