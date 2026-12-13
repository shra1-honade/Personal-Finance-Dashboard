import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { items } from "@/db/schema";
import { encrypt } from "@/lib/crypto";
import { plaid } from "@/providers/plaid";
import { syncItem } from "@/providers";

const Body = z.object({ publicToken: z.string().min(1), institutionName: z.string().default("Bank") });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const data = await plaid().item.exchangePublicToken({ public_token: parsed.data.publicToken });
  const db = getDb();
  const item = db.insert(items).values({
    provider: "plaid", externalId: data.item_id,
    institutionName: parsed.data.institutionName, accessTokenEnc: encrypt(data.access_token),
  }).onConflictDoUpdate({ target: items.externalId, set: { accessTokenEnc: encrypt(data.access_token), status: "ok" } })
    .returning().get();

  const stats = await syncItem(db, item);
  return NextResponse.json({ itemId: item.id, stats });
}
