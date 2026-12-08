import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { LEAD_STATUSES } from "../domain/leads/lead-status";
import type { LeadItem } from "../domain/leads/lead";
import type { CustomerQuestion, LeadAnswer } from "../domain/catalog/customer-question";
import type { ChoiceGroup, PricingRule, Quote, QuoteInput, Surcharge } from "../domain/pricing/types";

export const leadStatus = pgEnum("lead_status", LEAD_STATUSES);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the cookie token: a leaked table cannot be replayed as live sessions.
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// A browser that has signed in to the account; its attempts skip the per-email sign-in limit.
export const trustedDevices = pgTable(
  "trusted_devices",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("trusted_devices_user_idx").on(t.userId)],
);

// Keyed by user: a new reset request overwrites the earlier link instead of adding one.
export const passwordResets = pgTable("password_resets", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// A new sign-in email waiting for its owner to open the link; one per user, a new request replaces it.
export const emailChanges = pgTable("email_changes", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  newEmail: text("new_email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// A sign-up waiting for its email to be confirmed; the account is created only from the link.
export const pendingSignUps = pgTable(
  "pending_sign_ups",
  {
    tokenHash: text("token_hash").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    businessName: text("business_name").notNull(),
    slug: text("slug").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("pending_sign_ups_expires_idx").on(t.expiresAt)],
);

export const businesses = pgTable(
  "businesses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable: the demo business is seeded without an owner.
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    telegramChatId: text("telegram_chat_id"),
    telegramChatName: text("telegram_chat_name"),
    phone: text("phone"),
    address: text("address"),
    accentColor: text("accent_color"),
    logoUrl: text("logo_url"),
    questions: jsonb("questions").$type<CustomerQuestion[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index("businesses_owner_idx").on(t.ownerId)],
);

// Addresses a business used before; they redirect to its current one and stay reserved for it,
// so links and QR codes already handed out never lead to another business.
export const businessSlugs = pgTable("business_slugs", {
  slug: text("slug").primaryKey(),
  businessId: uuid("business_id")
    .notNull()
    .references(() => businesses.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
});

export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // jsonb keeps the rule as one discriminated union instead of a column per pricing kind.
    rule: jsonb("rule").$type<PricingRule>().notNull(),
    surcharges: jsonb("surcharges").$type<Surcharge[]>().notNull().default([]),
    choices: jsonb("choices").$type<ChoiceGroup[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("services_business_idx").on(t.businessId)],
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    comment: text("comment"),
    answers: jsonb("answers").$type<LeadAnswer[]>().notNull().default([]),
    input: jsonb("input").$type<QuoteInput>().notNull(),
    // Snapshot of the price the customer saw, so later price changes do not rewrite old leads.
    quote: jsonb("quote").$type<Quote>().notNull(),
    total: bigint("total", { mode: "number" }).notNull(),
    // Every service in the request. service_id, input and quote above still hold the first one, so a
    // deployment that predates this column keeps working until they are dropped.
    items: jsonb("items").$type<LeadItem[]>().notNull().default([]),
    followUpOn: date("follow_up_on", { mode: "string" }),
    status: leadStatus("status").notNull().default("new"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("leads_business_status_idx").on(t.businessId, t.status, t.createdAt)],
);

export const leadStatusChanges = pgTable(
  "lead_status_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    fromStatus: leadStatus("from_status").notNull(),
    toStatus: leadStatus("to_status").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull(),
  },
  (t) => [index("lead_status_changes_lead_idx").on(t.leadId, t.at)],
);

// The owner's own notes on a lead ("call back on Thursday"); the customer never sees them.
export const leadNotes = pgTable(
  "lead_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("lead_notes_lead_idx").on(t.leadId, t.createdAt)],
);

// One row per key: a new window overwrites the old count, so the table grows only with distinct keys.
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  hits: integer("hits").notNull(),
});

// A one-time token from the "Connect Telegram" link; the chat that sends it back gets linked.
export const telegramLinks = pgTable("telegram_links", {
  businessId: uuid("business_id")
    .primaryKey()
    .references(() => businesses.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
