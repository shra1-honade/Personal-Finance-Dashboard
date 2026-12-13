import { NextResponse } from "next/server";
import { plaid, plaidCountryCodes, plaidProducts } from "@/providers/plaid";

export async function POST() {
  const data = await plaid().link.createToken({
    user: { client_user_id: "self" }, // single-user app
    client_name: "Personal Finance Dashboard",
    products: plaidProducts,
    country_codes: plaidCountryCodes(),
    language: "en",
  });
  return NextResponse.json({ linkToken: data.link_token });
}
