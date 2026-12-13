import { NextResponse } from "next/server";
import Anthropic, { CredentialsError } from "@anthropic-ai/sdk";
import { z } from "zod";
import { dbPath, getDb } from "@/db/client";
import { answer } from "@/chat/agent";

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) }))
    .min(1).max(40)
    .refine((m) => m.at(-1)!.role === "user", "Last message must be from the user"),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    return NextResponse.json(await answer(getDb(), dbPath(), parsed.data.messages));
  } catch (err) {
    if (err instanceof CredentialsError || err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "Claude isn't configured. Run `ant auth login` or set ANTHROPIC_API_KEY in .env, then restart." }, { status: 503 });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Rate limited by the Claude API. Try again in a moment." }, { status: 429 });
    }
    if (err instanceof Anthropic.APIConnectionError) {
      return NextResponse.json({ error: "Couldn't reach the Claude API. Check your internet connection." }, { status: 502 });
    }
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json({ error: `Claude API error (${err.status ?? "network"}).` }, { status: 502 });
    }
    throw err;
  }
}
