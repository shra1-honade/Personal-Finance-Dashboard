import { sql } from "drizzle-orm";
import {
  sqliteTable, text, integer, primaryKey, index, uniqueIndex,
} from "drizzle-orm/sqlite-core";

const createdAt = () =>
  text("created_at").notNull().default(sql`(datetime('now'))`);

/** One connection to one institution (a Plaid Item, a CSV source, or demo data). */
export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  provider: text("provider", { enum: ["plaid", "demo", "csv"] }).notNull(),
  externalId: text("external_id").notNull().unique(),
  institutionName: text("institution_name").notNull(),
  /** AES-256-GCM encrypted Plaid access token (see lib/crypto). */
  accessTokenEnc: text("access_token_enc"),
  cursor: text("cursor"),
  status: text("status", { enum: ["ok", "login_required", "error"] }).notNull().default("ok"),
  lastSyncedAt: text("last_synced_at"),
  createdAt: createdAt(),
});

export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemId: integer("item_id").notNull().references(() => items.id, { onDelete: "cascade" }),
  externalId: text("external_id").notNull(),
  name: text("name").notNull(),
  mask: text("mask"),
  type: text("type").notNull(),        // plaid: depository | credit | loan | investment | other
  subtype: text("subtype"),
  kind: text("kind", { enum: ["asset", "liability"] }).notNull(),
  currency: text("currency").notNull().default("USD"),
  /** Signed: assets positive, liabilities negative. Net worth = SUM. */
  balanceCents: integer("balance_cents").notNull(),
  hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
}, (t) => [uniqueIndex("accounts_item_ext").on(t.itemId, t.externalId)]);

export const balanceSnapshots = sqliteTable("balance_snapshots", {
  accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  date: text("date").notNull(),        // YYYY-MM-DD
  balanceCents: integer("balance_cents").notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.date] })]);

export const categories = sqliteTable("categories", {
  slug: text("slug").primaryKey(),     // Plaid PFC primary, e.g. FOOD_AND_DRINK
  name: text("name").notNull(),
  kind: text("kind", { enum: ["income", "expense", "transfer"] }).notNull(),
});

export const transactions = sqliteTable("transactions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  externalId: text("external_id").notNull().unique(),
  date: text("date").notNull(),        // YYYY-MM-DD
  /** Money in positive, money out negative. */
  amountCents: integer("amount_cents").notNull(),
  merchant: text("merchant"),
  description: text("description").notNull(),
  category: text("category").notNull().references(() => categories.slug),
  /** Finest-grained label from the source, e.g. Plaid PFC detailed FOOD_AND_DRINK_RESTAURANT. */
  categoryDetailed: text("category_detailed"),
  /** User's override; survives re-syncs. Effective = COALESCE(override, category). */
  categoryOverride: text("category_override").references(() => categories.slug),
  /** Who set the override: 'manual' or 'rule:<pattern>'. Manual wins; rule overrides follow their rule. */
  overrideSource: text("override_source"),
  pending: integer("pending", { mode: "boolean" }).notNull().default(false),
  notes: text("notes"),
  createdAt: createdAt(),
}, (t) => [index("transactions_date").on(t.date), index("transactions_account").on(t.accountId)]);

export const dashboardWidgets = sqliteTable("dashboard_widgets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(),
  position: integer("position").notNull(),
  config: text("config", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
});

export type Item = typeof items.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;

/** Owner preferences (key → JSON value), e.g. savings_target. Lives in the local DB, not the repo. */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

/** "Transactions whose merchant/description contains X → category Y." Applied at ingest and on creation. */
export const categoryRules = sqliteTable("category_rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Lowercased substring matched against merchant, then description. */
  pattern: text("pattern").notNull().unique(),
  category: text("category").notNull().references(() => categories.slug),
  createdAt: createdAt(),
});
export type CategoryRule = typeof categoryRules.$inferSelect;
