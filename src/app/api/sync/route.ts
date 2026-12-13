import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { syncAll } from "@/providers";

export async function POST() {
  return NextResponse.json({ results: await syncAll(getDb()) });
}
