import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { commitImport, removeDemoData } from "@/import/commit";
import { ImportBody, toRequest } from "../schema";

export async function POST(req: Request) {
  const parsed = ImportBody.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    const result = commitImport(getDb(), toRequest(parsed.data));
    revalidatePath("/", "layout");
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}

export async function DELETE() {
  const removed = removeDemoData(getDb());
  revalidatePath("/", "layout");
  return NextResponse.json({ removed });
}
