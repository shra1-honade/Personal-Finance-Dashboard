import { sql } from "drizzle-orm";

/**
 * Shared SQL fragments over a transactions table aliased `t`. Always use these instead of the raw
 * columns so user overrides win everywhere.
 */
export const EFFECTIVE_CATEGORY = sql`COALESCE(t.category_override, t.category)`;

/** Detailed category; when the user overrode the category, the override replaces the source's detail. */
export const EFFECTIVE_DETAILED = sql`CASE WHEN t.category_override IS NOT NULL THEN t.category_override
  ELSE COALESCE(t.category_detailed, t.category) END`;
