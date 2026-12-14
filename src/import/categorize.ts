/**
 * Categorizes imported rows into the app's taxonomy (Plaid PFC primary + detailed).
 * Order: transfers/income by description → merchant dictionary → the bank's own category → OTHER.
 * The user's category rules still apply on top at ingest.
 */
export interface Categorized { category: string; detailed: string; merchant: string | null }

type Entry = [RegExp, string, string, string?]; // pattern, primary, detailed, canonical merchant name

// Money movement between the owner's own accounts and income. Checked first: never "spending".
const MOVEMENT: ((d: string, inflow: boolean) => [string, string] | null)[] = [
  (d) => /payroll|direct dep|dir dep|salary|paycheck/.test(d) ? ["INCOME", "INCOME_WAGES"] : null,
  (d) => /interest (paid|earned|payment)|^interest$/.test(d) ? ["INCOME", "INCOME_INTEREST_EARNED"] : null,
  (d) => /autopay|payment.*thank you|thank you.*payment|e-?payment|online payment|card payment|pymt|crcardpmt|applecard/.test(d)
    ? ["LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT"] : null,
  (d) => /(chase|capital one|amex|american express|discover|citi).*(payment|pmt)/.test(d) ? ["LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT"] : null,
  (d, inflow) => /transfer|xfer|to savings|from savings|to checking|from checking/.test(d) && !/zelle|venmo|paypal/.test(d)
    ? (inflow ? ["TRANSFER_IN", "TRANSFER_IN_ACCOUNT_TRANSFER"] : ["TRANSFER_OUT", "TRANSFER_OUT_ACCOUNT_TRANSFER"]) : null,
];

const MERCHANTS: Entry[] = [
  [/starbucks/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", "Starbucks"],
  [/blue bottle/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", "Blue Bottle Coffee"],
  [/peet'?s|dunkin|philz|coffee|cafe|espresso/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE"],
  [/doordash/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", "DoorDash"],
  [/uber ?eats/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", "Uber Eats"],
  [/grubhub|postmates|caviar/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT"],
  [/mcdonald|chipotle|taco bell|burger|wendy|chick-fil-a|subway|five guys|in-n-out/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD"],
  [/trader joe/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES", "Trader Joe's"],
  [/whole foods|wholefds/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES", "Whole Foods"],
  [/safeway|kroger|aldi|sprouts|wegmans|h-e-b|heb |publix|grocery|market/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES"],
  [/restaurant|grill|kitchen|bistro|pizza|sushi|ramen|bar & |tavern|diner|cantina/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT"],
  [/\buber\b/, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", "Uber"],
  [/lyft/, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", "Lyft"],
  [/shell|chevron|exxon|\bmobil\b|arco|\b76\b|sunoco|\bbp\b|valero|costco gas/, "TRANSPORTATION", "TRANSPORTATION_GAS"],
  [/parking|toll|fastrak|e-?zpass/, "TRANSPORTATION", "TRANSPORTATION_PARKING"],
  [/netflix/, "ENTERTAINMENT", "ENTERTAINMENT_TV_AND_MOVIES", "Netflix"],
  [/hulu|disney\+|disney plus|hbo|max\.com|paramount|peacock|youtube premium|amc |regal|cinema/, "ENTERTAINMENT", "ENTERTAINMENT_TV_AND_MOVIES"],
  [/spotify/, "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO", "Spotify"],
  [/apple music|audible|pandora|sirius/, "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO"],
  [/steam|playstation|xbox|nintendo/, "ENTERTAINMENT", "ENTERTAINMENT_VIDEO_GAMES"],
  [/amazon|amzn/, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_ONLINE_MARKETPLACES", "Amazon"],
  [/target/, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SUPERSTORES", "Target"],
  [/walmart|wal-mart/, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SUPERSTORES", "Walmart"],
  [/costco/, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SUPERSTORES", "Costco"],
  [/apple store|apple\.com\/bill|best buy/, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_ELECTRONICS"],
  [/cvs|walgreens|rite aid|pharmacy/, "MEDICAL", "MEDICAL_PHARMACIES_AND_SUPPLEMENTS"],
  [/fitness|gym|equinox|crossfit|peloton|yoga/, "PERSONAL_CARE", "PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS"],
  [/comcast|xfinity|spectrum|verizon fios|at&t internet|sonic\.net/, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_INTERNET_AND_CABLE"],
  [/verizon|t-mobile|at&t|mint mobile|visible/, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_TELEPHONE"],
  [/pg&e|pge|con ?ed|edison|duke energy|electric|power co/, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_GAS_AND_ELECTRICITY"],
  [/water|sewer/, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_WATER"],
  [/\brent\b|apartments|property mgmt|leasing/, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_RENT"],
  [/delta air/, "TRAVEL", "TRAVEL_FLIGHTS", "Delta Air Lines"],
  [/united air|american air|southwest|jetblue|alaska air|airlines/, "TRAVEL", "TRAVEL_FLIGHTS"],
  [/airbnb|marriott|hilton|hyatt|hotel|vrbo/, "TRAVEL", "TRAVEL_LODGING"],
  [/annual fee|late fee|overdraft|foreign transaction fee|service fee|interest charge/, "BANK_FEES", "BANK_FEES_OTHER_BANK_FEES"],
];

// The bank's own category column (Chase, Capital One…), as a fallback.
const SOURCE_CATEGORY: [RegExp, string, string][] = [
  [/bills|utilit/, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_OTHER_UTILITIES"],
  [/groceries|grocery/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_GROCERIES"],
  [/food|dining|restaurant/, "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT"],
  [/gas|fuel|automotive/, "TRANSPORTATION", "TRANSPORTATION_GAS"],
  [/travel|airfare|lodging/, "TRAVEL", "TRAVEL_OTHER_TRAVEL"],
  [/entertainment/, "ENTERTAINMENT", "ENTERTAINMENT_OTHER_ENTERTAINMENT"],
  [/shopping|merchandise|retail/, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_OTHER_GENERAL_MERCHANDISE"],
  [/health|medical|pharmac/, "MEDICAL", "MEDICAL_OTHER_MEDICAL"],
  [/personal|wellness/, "PERSONAL_CARE", "PERSONAL_CARE_OTHER_PERSONAL_CARE"],
  [/home/, "HOME_IMPROVEMENT", "HOME_IMPROVEMENT_OTHER_HOME_IMPROVEMENT"],
  [/fees|fee/, "BANK_FEES", "BANK_FEES_OTHER_BANK_FEES"],
  [/professional|service|education/, "GENERAL_SERVICES", "GENERAL_SERVICES_OTHER_GENERAL_SERVICES"],
  [/gift|donat|charit/, "GOVERNMENT_AND_NON_PROFIT", "GOVERNMENT_AND_NON_PROFIT_DONATIONS"],
  [/payment|credit/, "LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT"],
];

/** "SQ *BLUE BOTTLE COFFEE #123 SAN FRANCISCO CA" → "Blue Bottle Coffee". */
export function cleanMerchant(description: string): string {
  let s = description.replace(/^(sq|tst|sp|pp|paypal|dd|ddbr|py|in)\s?\*\s?/i, "");
  s = s.replace(/\s+#?\d{3,}.*$/, "").replace(/\s{2,}.*$/, "").replace(/\s+[A-Z]{2}$/, "");
  s = s.replace(/[*#].*$/, "").trim() || description.trim();
  return s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/'S\b/g, "'s");
}

export function categorize(description: string, amountCents: number, sourceCategory?: string): Categorized {
  const d = description.toLowerCase();
  for (const rule of MOVEMENT) {
    const hit = rule(d, amountCents > 0);
    if (hit) return { category: hit[0], detailed: hit[1], merchant: null };
  }
  for (const [re, cat, det, name] of MERCHANTS) {
    if (re.test(d)) return { category: cat, detailed: det, merchant: name ?? cleanMerchant(description) };
  }
  const src = sourceCategory?.toLowerCase();
  if (src) for (const [re, cat, det] of SOURCE_CATEGORY) {
    if (re.test(src)) return { category: cat, detailed: det, merchant: cat === "LOAN_PAYMENTS" ? null : cleanMerchant(description) };
  }
  if (amountCents > 0) return { category: "TRANSFER_IN", detailed: "TRANSFER_IN_DEPOSIT", merchant: null };
  return { category: "OTHER", detailed: "OTHER_OTHER", merchant: cleanMerchant(description) };
}
