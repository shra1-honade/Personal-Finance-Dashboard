import { sql } from "drizzle-orm";

/** Effective category (user override wins). */
export const effectiveCategory = sql`COALESCE(t.category_override, t.category)`;
