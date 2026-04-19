import { createId } from "@paralleldrive/cuid2";
import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  decimal,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => createId());

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdateFn(() => new Date()),
};

export const approvalStatus = pgEnum("approval_status", [
  "pending",
  "approved",
  "rejected",
  "suspended",
]);

export const userPlan = pgEnum("user_plan", ["trial", "basic", "pro", "custom"]);

export const languageCode = pgEnum("language_code", ["ru", "uz", "en"]);

export const adminRole = pgEnum("admin_role", ["admin", "super_admin"]);

export const platformKey = pgEnum("platform_key", [
  "telegram",
  "instagram",
  "facebook",
  "twitter",
  "linkedin",
]);

export const socialAccountStatus = pgEnum("social_account_status", [
  "active",
  "expired",
  "revoked",
]);

export const postStatus = pgEnum("post_status", [
  "draft",
  "ready",
  "scheduled",
  "publishing",
  "published",
  "failed",
  "cancelled",
]);

export const imageSource = pgEnum("image_source", [
  "ai",
  "user_prompt",
  "user_upload",
]);

export const publicationStatus = pgEnum("publication_status", [
  "pending",
  "published",
  "failed",
]);

export const usageType = pgEnum("usage_type", [
  "text_generation",
  "image_generation",
  "publish",
  "scrape",
]);

export const usageProvider = pgEnum("usage_provider", [
  "anthropic",
  "replicate",
  "platform",
  "internal",
]);

export const approvalAction = pgEnum("approval_action", [
  "approve",
  "reject",
  "suspend",
  "restore",
]);

export const courseStatus = pgEnum("course_status", [
  "draft",
  "published",
  "archived",
]);

export const leadStatus = pgEnum("lead_status", [
  "new",
  "contacted",
  "qualified",
  "enrolled",
  "lost",
]);

export const leadSource = pgEnum("lead_source", [
  "landing",
  "telegram",
  "referral",
  "social",
  "manual",
]);

export const leadMessageChannel = pgEnum("lead_message_channel", [
  "telegram",
  "email",
]);

export const leadMessageDirection = pgEnum("lead_message_direction", [
  "outbound",
  "inbound",
]);

// ---------------- users ----------------
export const users = pgTable(
  "users",
  {
    id: id(),
    telegramId: bigint("telegram_id", { mode: "bigint" }).notNull().unique(),
    telegramUsername: text("telegram_username"),
    firstName: text("first_name"),
    languagePreference: languageCode("language_preference")
      .default("en")
      .notNull(),
    approvalStatus: approvalStatus("approval_status")
      .default("pending")
      .notNull(),
    approvedBy: text("approved_by"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    creditsRemaining: decimal("credits_remaining", { precision: 10, scale: 4 })
      .default("0")
      .notNull(),
    plan: userPlan("plan").default("trial").notNull(),
    ...timestamps,
  },
  (t) => ({
    approvalIdx: index("users_approval_idx").on(t.approvalStatus),
  }),
);

// ---------------- admins ----------------
export const admins = pgTable("admins", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: adminRole("role").default("admin").notNull(),
  passwordHash: text("password_hash"),
  ...timestamps,
});

// ---------------- projects ----------------
export const projects = pgTable("projects", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  websiteUrl: text("website_url"),
  scrapedContext: text("scraped_context"),
  brandVoice: text("brand_voice"),
  targetAudience: text("target_audience"),
  defaultLanguage: languageCode("default_language").default("en").notNull(),
  defaultPlatforms: jsonb("default_platforms").$type<string[]>().default([]),
  ...timestamps,
});

// ---------------- social_accounts ----------------
export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: platformKey("platform").notNull(),
    accountLabel: text("account_label"),
    oauthAccessTokenEncrypted: text("oauth_access_token_encrypted"),
    oauthRefreshTokenEncrypted: text("oauth_refresh_token_encrypted"),
    oauthExpiresAt: timestamp("oauth_expires_at", { withTimezone: true }),
    platformAccountId: text("platform_account_id").notNull(),
    platformMetadata: jsonb("platform_metadata").$type<Record<string, unknown>>(),
    status: socialAccountStatus("status").default("active").notNull(),
    ...timestamps,
  },
  (t) => ({
    uniq: uniqueIndex("social_user_platform_acct_uniq").on(
      t.userId,
      t.platform,
      t.platformAccountId,
    ),
  }),
);

// ---------------- posts ----------------
export const posts = pgTable(
  "posts",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: postStatus("status").default("draft").notNull(),
    language: languageCode("language").notNull(),
    text: text("text").notNull(),
    imageUrl: text("image_url"),
    imagePrompt: text("image_prompt"),
    imageSource: imageSource("image_source"),
    targetPlatforms: jsonb("target_platforms").$type<string[]>().default([]),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    regenerationCount: integer("regeneration_count").default(0).notNull(),
    parentPostId: text("parent_post_id"),
    ...timestamps,
  },
  (t) => ({
    userStatusIdx: index("posts_user_status_idx").on(t.userId, t.status),
    scheduledIdx: index("posts_scheduled_idx")
      .on(t.scheduledFor)
      .where(sql`${t.status} = 'scheduled'`),
  }),
);

// ---------------- post_publications ----------------
export const postPublications = pgTable("post_publications", {
  id: id(),
  postId: text("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  socialAccountId: text("social_account_id")
    .notNull()
    .references(() => socialAccounts.id),
  platform: platformKey("platform").notNull(),
  status: publicationStatus("status").default("pending").notNull(),
  platformPostId: text("platform_post_id"),
  errorMessage: text("error_message"),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  ...timestamps,
});

// ---------------- usage_events ----------------
export const usageEvents = pgTable(
  "usage_events",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: usageType("type").notNull(),
    provider: usageProvider("provider").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    costUsd: decimal("cost_usd", { precision: 10, scale: 6 })
      .default("0")
      .notNull(),
    postId: text("post_id").references(() => posts.id, { onDelete: "set null" }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (t) => ({
    userCreatedIdx: index("usage_user_created_idx").on(t.userId, t.createdAt),
  }),
);

// ---------------- pricing_config ----------------
export const pricingConfig = pgTable("pricing_config", {
  id: id(),
  anthropicMarkupMultiplier: decimal("anthropic_markup_multiplier", {
    precision: 6,
    scale: 3,
  })
    .default("2.0")
    .notNull(),
  replicateMarkupMultiplier: decimal("replicate_markup_multiplier", {
    precision: 6,
    scale: 3,
  })
    .default("2.0")
    .notNull(),
  defaultTrialCreditsUsd: decimal("default_trial_credits_usd", {
    precision: 10,
    scale: 4,
  })
    .default("1.0000")
    .notNull(),
  denyListKeywords: jsonb("deny_list_keywords").$type<string[]>().default([]),
  autoRunEnabled: boolean("auto_run_enabled").default(true).notNull(),
  ...timestamps,
});

// ---------------- approval_audit ----------------
export const approvalAudit = pgTable("approval_audit", {
  id: id(),
  adminId: text("admin_id").references(() => admins.id),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  action: approvalAction("action").notNull(),
  reason: text("reason"),
  ...timestamps,
});

// ---------------- courses ----------------
export const courses = pgTable(
  "courses",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    description: text("description"),
    language: languageCode("language").default("ru").notNull(),
    priceUsd: decimal("price_usd", { precision: 10, scale: 2 })
      .default("0")
      .notNull(),
    durationWeeks: integer("duration_weeks").default(4).notNull(),
    outline: jsonb("outline").$type<{ title: string; lessons: string[] }[]>().default([]),
    benefits: jsonb("benefits").$type<string[]>().default([]),
    targetAudience: text("target_audience"),
    brandVoice: text("brand_voice"),
    heroImageUrl: text("hero_image_url"),
    enrollmentUrl: text("enrollment_url"),
    telegramChannelId: text("telegram_channel_id"),
    status: courseStatus("status").default("draft").notNull(),
    ownerAdminId: text("owner_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (t) => ({
    statusIdx: index("courses_status_idx").on(t.status),
  }),
);

// ---------------- leads ----------------
export const leads = pgTable(
  "leads",
  {
    id: id(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    telegramId: bigint("telegram_id", { mode: "bigint" }),
    telegramUsername: text("telegram_username"),
    language: languageCode("language").default("ru").notNull(),
    source: leadSource("source").default("landing").notNull(),
    status: leadStatus("status").default("new").notNull(),
    notes: text("notes"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    referrer: text("referrer"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    dripStep: integer("drip_step").default(0).notNull(),
    nextDripAt: timestamp("next_drip_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    courseStatusIdx: index("leads_course_status_idx").on(t.courseId, t.status),
    nextDripIdx: index("leads_next_drip_idx").on(t.nextDripAt),
    emailIdx: index("leads_email_idx").on(t.email),
  }),
);

// ---------------- lead_messages ----------------
export const leadMessages = pgTable(
  "lead_messages",
  {
    id: id(),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    channel: leadMessageChannel("channel").notNull(),
    direction: leadMessageDirection("direction").notNull(),
    subject: text("subject"),
    body: text("body").notNull(),
    aiGenerated: boolean("ai_generated").default(false).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (t) => ({
    leadIdx: index("lead_messages_lead_idx").on(t.leadId, t.createdAt),
  }),
);

// ---------------- marketing_assets (course promo posts/images) ----------------
export const marketingAssets = pgTable(
  "marketing_assets",
  {
    id: id(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    platform: platformKey("platform").notNull(),
    language: languageCode("language").notNull(),
    text: text("text").notNull(),
    imageUrl: text("image_url"),
    imagePrompt: text("image_prompt"),
    angle: text("angle"),
    status: postStatus("status").default("ready").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (t) => ({
    courseIdx: index("marketing_assets_course_idx").on(t.courseId),
  }),
);

// ---------------- conversation state (bot wizard) ----------------
export const botSessions = pgTable("bot_sessions", {
  id: id(),
  telegramId: bigint("telegram_id", { mode: "bigint" }).notNull().unique(),
  state: jsonb("state").$type<Record<string, unknown>>().default({}).notNull(),
  ...timestamps,
});

// ---------------- relations ----------------
export const userRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  socialAccounts: many(socialAccounts),
  posts: many(posts),
  usageEvents: many(usageEvents),
}));

export const projectRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  posts: many(posts),
}));

export const postRelations = relations(posts, ({ one, many }) => ({
  project: one(projects, { fields: [posts.projectId], references: [projects.id] }),
  user: one(users, { fields: [posts.userId], references: [users.id] }),
  publications: many(postPublications),
}));

export const socialAccountRelations = relations(socialAccounts, ({ one }) => ({
  user: one(users, { fields: [socialAccounts.userId], references: [users.id] }),
}));

export const courseRelations = relations(courses, ({ many, one }) => ({
  leads: many(leads),
  owner: one(admins, {
    fields: [courses.ownerAdminId],
    references: [admins.id],
  }),
}));

export const leadRelations = relations(leads, ({ one, many }) => ({
  course: one(courses, { fields: [leads.courseId], references: [courses.id] }),
  messages: many(leadMessages),
}));

export const leadMessageRelations = relations(leadMessages, ({ one }) => ({
  lead: one(leads, { fields: [leadMessages.leadId], references: [leads.id] }),
}));
