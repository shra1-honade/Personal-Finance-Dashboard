/** Seed taxonomy: Plaid personal_finance_category primaries. */
export const CATEGORY_SEED = [
  { slug: "INCOME", name: "Income", kind: "income" },
  { slug: "TRANSFER_IN", name: "Transfer in", kind: "transfer" },
  { slug: "TRANSFER_OUT", name: "Transfer out", kind: "transfer" },
  { slug: "LOAN_PAYMENTS", name: "Loan & card payments", kind: "transfer" },
  { slug: "BANK_FEES", name: "Bank fees", kind: "expense" },
  { slug: "ENTERTAINMENT", name: "Entertainment", kind: "expense" },
  { slug: "FOOD_AND_DRINK", name: "Food & drink", kind: "expense" },
  { slug: "GENERAL_MERCHANDISE", name: "Shopping", kind: "expense" },
  { slug: "HOME_IMPROVEMENT", name: "Home improvement", kind: "expense" },
  { slug: "MEDICAL", name: "Medical", kind: "expense" },
  { slug: "PERSONAL_CARE", name: "Personal care", kind: "expense" },
  { slug: "GENERAL_SERVICES", name: "Services", kind: "expense" },
  { slug: "GOVERNMENT_AND_NON_PROFIT", name: "Government & donations", kind: "expense" },
  { slug: "TRANSPORTATION", name: "Transportation", kind: "expense" },
  { slug: "TRAVEL", name: "Travel", kind: "expense" },
  { slug: "RENT_AND_UTILITIES", name: "Rent & utilities", kind: "expense" },
  { slug: "OTHER", name: "Other", kind: "expense" },
] as const;

export type CategorySlug = (typeof CATEGORY_SEED)[number]["slug"];
export const CATEGORY_SLUGS = new Set<string>(CATEGORY_SEED.map((c) => c.slug));
