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

// ============================================================
// CRM module
// ============================================================

export const workspaceRole = pgEnum("workspace_role", [
  "owner",
  "admin",
  "member",
  "viewer",
]);

export const workspacePlan = pgEnum("workspace_plan", [
  "free",
  "pro",
  "business",
  "enterprise",
]);

export const dealStatus = pgEnum("deal_status", ["open", "won", "lost"]);

export const activityType = pgEnum("activity_type", [
  "call",
  "email",
  "meeting",
  "sms",
  "task",
  "other",
]);

export const activityStatus = pgEnum("activity_status", [
  "planned",
  "completed",
  "cancelled",
]);

export const taskStatus = pgEnum("task_status", ["open", "done", "cancelled"]);

export const taskPriority = pgEnum("task_priority", [
  "low",
  "normal",
  "high",
  "urgent",
]);

export const contactStatus = pgEnum("contact_status", [
  "lead",
  "active",
  "customer",
  "archived",
]);

export const auditActorType = pgEnum("audit_actor_type", [
  "admin",
  "api_key",
  "system",
]);

export const workspaces = pgTable(
  "workspaces",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    plan: workspacePlan("plan").default("free").notNull(),
    timezone: text("timezone").default("UTC").notNull(),
    defaultCurrency: text("default_currency").default("USD").notNull(),
    settings: jsonb("settings").$type<Record<string, unknown>>().default({}),
    ...timestamps,
  },
  (t) => ({
    slugIdx: uniqueIndex("workspaces_slug_idx").on(t.slug),
  }),
);

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    adminId: text("admin_id")
      .notNull()
      .references(() => admins.id, { onDelete: "cascade" }),
    role: workspaceRole("role").default("member").notNull(),
    invitedBy: text("invited_by").references(() => admins.id),
    ...timestamps,
  },
  (t) => ({
    uniq: uniqueIndex("workspace_members_uniq").on(t.workspaceId, t.adminId),
    adminIdx: index("workspace_members_admin_idx").on(t.adminId),
  }),
);

export const crmApiKeys = pgTable(
  "crm_api_keys",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    keyPrefix: text("key_prefix").notNull(),
    scopes: jsonb("scopes").$type<string[]>().default([]).notNull(),
    createdBy: text("created_by").references(() => admins.id),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    workspaceIdx: index("crm_api_keys_workspace_idx").on(t.workspaceId),
  }),
);

export const crmCompanies = pgTable(
  "crm_companies",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    domain: text("domain"),
    industry: text("industry"),
    size: text("size"),
    website: text("website"),
    phone: text("phone"),
    address: text("address"),
    city: text("city"),
    country: text("country"),
    description: text("description"),
    ownerId: text("owner_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    customFields: jsonb("custom_fields")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    ...timestamps,
  },
  (t) => ({
    wsNameIdx: index("crm_companies_ws_name_idx").on(t.workspaceId, t.name),
    domainUniq: uniqueIndex("crm_companies_ws_domain_uniq")
      .on(t.workspaceId, t.domain)
      .where(sql`${t.domain} IS NOT NULL`),
  }),
);

export const crmContacts = pgTable(
  "crm_contacts",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    firstName: text("first_name"),
    lastName: text("last_name"),
    email: text("email"),
    phone: text("phone"),
    jobTitle: text("job_title"),
    companyId: text("company_id").references(() => crmCompanies.id, {
      onDelete: "set null",
    }),
    ownerId: text("owner_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    status: contactStatus("status").default("lead").notNull(),
    source: text("source"),
    address: text("address"),
    city: text("city"),
    country: text("country"),
    timezone: text("timezone"),
    languagePreference: text("language_preference"),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    customFields: jsonb("custom_fields")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    wsEmailIdx: index("crm_contacts_ws_email_idx").on(t.workspaceId, t.email),
    wsCompanyIdx: index("crm_contacts_ws_company_idx").on(
      t.workspaceId,
      t.companyId,
    ),
    wsStatusIdx: index("crm_contacts_ws_status_idx").on(t.workspaceId, t.status),
  }),
);

export const crmPipelines = pgTable(
  "crm_pipelines",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    isDefault: boolean("is_default").default(false).notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    wsNameUniq: uniqueIndex("crm_pipelines_ws_name_uniq").on(
      t.workspaceId,
      t.name,
    ),
  }),
);

export const crmStages = pgTable(
  "crm_stages",
  {
    id: id(),
    pipelineId: text("pipeline_id")
      .notNull()
      .references(() => crmPipelines.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull(),
    probability: decimal("probability", { precision: 5, scale: 4 })
      .default("0.5")
      .notNull(),
    isWon: boolean("is_won").default(false).notNull(),
    isLost: boolean("is_lost").default(false).notNull(),
    ...timestamps,
  },
  (t) => ({
    pipelinePosIdx: index("crm_stages_pipeline_pos_idx").on(
      t.pipelineId,
      t.position,
    ),
  }),
);

export const crmDeals = pgTable(
  "crm_deals",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    pipelineId: text("pipeline_id")
      .notNull()
      .references(() => crmPipelines.id, { onDelete: "restrict" }),
    stageId: text("stage_id")
      .notNull()
      .references(() => crmStages.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description"),
    value: decimal("value", { precision: 14, scale: 2 }).default("0").notNull(),
    currency: text("currency").default("USD").notNull(),
    status: dealStatus("status").default("open").notNull(),
    contactId: text("contact_id").references(() => crmContacts.id, {
      onDelete: "set null",
    }),
    companyId: text("company_id").references(() => crmCompanies.id, {
      onDelete: "set null",
    }),
    ownerId: text("owner_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    expectedCloseDate: timestamp("expected_close_date", { withTimezone: true }),
    wonAt: timestamp("won_at", { withTimezone: true }),
    lostAt: timestamp("lost_at", { withTimezone: true }),
    lostReason: text("lost_reason"),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    customFields: jsonb("custom_fields")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    ...timestamps,
  },
  (t) => ({
    wsStatusIdx: index("crm_deals_ws_status_idx").on(t.workspaceId, t.status),
    pipelineStageIdx: index("crm_deals_pipeline_stage_idx").on(
      t.pipelineId,
      t.stageId,
    ),
    wsOwnerIdx: index("crm_deals_ws_owner_idx").on(t.workspaceId, t.ownerId),
  }),
);

export const crmActivities = pgTable(
  "crm_activities",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    type: activityType("type").notNull(),
    subject: text("subject").notNull(),
    description: text("description"),
    contactId: text("contact_id").references(() => crmContacts.id, {
      onDelete: "set null",
    }),
    dealId: text("deal_id").references(() => crmDeals.id, {
      onDelete: "set null",
    }),
    companyId: text("company_id").references(() => crmCompanies.id, {
      onDelete: "set null",
    }),
    ownerId: text("owner_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    status: activityStatus("status").default("planned").notNull(),
    durationMinutes: integer("duration_minutes"),
    ...timestamps,
  },
  (t) => ({
    wsDueIdx: index("crm_activities_ws_due_idx").on(t.workspaceId, t.dueAt),
    contactIdx: index("crm_activities_contact_idx").on(t.contactId),
    dealIdx: index("crm_activities_deal_idx").on(t.dealId),
  }),
);

export const crmNotes = pgTable(
  "crm_notes",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    contactId: text("contact_id").references(() => crmContacts.id, {
      onDelete: "cascade",
    }),
    dealId: text("deal_id").references(() => crmDeals.id, {
      onDelete: "cascade",
    }),
    companyId: text("company_id").references(() => crmCompanies.id, {
      onDelete: "cascade",
    }),
    createdBy: text("created_by").references(() => admins.id),
    pinned: boolean("pinned").default(false).notNull(),
    ...timestamps,
  },
  (t) => ({
    contactIdx: index("crm_notes_contact_idx").on(t.contactId),
    dealIdx: index("crm_notes_deal_idx").on(t.dealId),
    companyIdx: index("crm_notes_company_idx").on(t.companyId),
  }),
);

export const crmTasks = pgTable(
  "crm_tasks",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: taskStatus("status").default("open").notNull(),
    priority: taskPriority("priority").default("normal").notNull(),
    assigneeId: text("assignee_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    contactId: text("contact_id").references(() => crmContacts.id, {
      onDelete: "set null",
    }),
    dealId: text("deal_id").references(() => crmDeals.id, {
      onDelete: "set null",
    }),
    companyId: text("company_id").references(() => crmCompanies.id, {
      onDelete: "set null",
    }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    wsStatusIdx: index("crm_tasks_ws_status_idx").on(t.workspaceId, t.status),
    assigneeIdx: index("crm_tasks_assignee_idx").on(t.assigneeId, t.status),
    dueIdx: index("crm_tasks_due_idx").on(t.workspaceId, t.dueAt),
  }),
);

export const crmAuditLog = pgTable(
  "crm_audit_log",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    actorType: auditActorType("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    diff: jsonb("diff").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    wsCreatedIdx: index("crm_audit_ws_created_idx").on(
      t.workspaceId,
      t.createdAt,
    ),
    entityIdx: index("crm_audit_entity_idx").on(t.entityType, t.entityId),
  }),
);

export const workspaceRelations = relations(workspaces, ({ many }) => ({
  members: many(workspaceMembers),
  apiKeys: many(crmApiKeys),
  contacts: many(crmContacts),
  companies: many(crmCompanies),
  pipelines: many(crmPipelines),
  deals: many(crmDeals),
}));

export const workspaceMemberRelations = relations(
  workspaceMembers,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceMembers.workspaceId],
      references: [workspaces.id],
    }),
    admin: one(admins, {
      fields: [workspaceMembers.adminId],
      references: [admins.id],
    }),
  }),
);

export const crmCompanyRelations = relations(crmCompanies, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [crmCompanies.workspaceId],
    references: [workspaces.id],
  }),
  owner: one(admins, {
    fields: [crmCompanies.ownerId],
    references: [admins.id],
  }),
  contacts: many(crmContacts),
  deals: many(crmDeals),
}));

export const crmContactRelations = relations(crmContacts, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [crmContacts.workspaceId],
    references: [workspaces.id],
  }),
  company: one(crmCompanies, {
    fields: [crmContacts.companyId],
    references: [crmCompanies.id],
  }),
  owner: one(admins, {
    fields: [crmContacts.ownerId],
    references: [admins.id],
  }),
  deals: many(crmDeals),
  activities: many(crmActivities),
  notes: many(crmNotes),
  tasks: many(crmTasks),
}));

export const crmPipelineRelations = relations(
  crmPipelines,
  ({ one, many }) => ({
    workspace: one(workspaces, {
      fields: [crmPipelines.workspaceId],
      references: [workspaces.id],
    }),
    stages: many(crmStages),
    deals: many(crmDeals),
  }),
);

export const crmStageRelations = relations(crmStages, ({ one, many }) => ({
  pipeline: one(crmPipelines, {
    fields: [crmStages.pipelineId],
    references: [crmPipelines.id],
  }),
  deals: many(crmDeals),
}));

export const crmDealRelations = relations(crmDeals, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [crmDeals.workspaceId],
    references: [workspaces.id],
  }),
  pipeline: one(crmPipelines, {
    fields: [crmDeals.pipelineId],
    references: [crmPipelines.id],
  }),
  stage: one(crmStages, {
    fields: [crmDeals.stageId],
    references: [crmStages.id],
  }),
  contact: one(crmContacts, {
    fields: [crmDeals.contactId],
    references: [crmContacts.id],
  }),
  company: one(crmCompanies, {
    fields: [crmDeals.companyId],
    references: [crmCompanies.id],
  }),
  owner: one(admins, {
    fields: [crmDeals.ownerId],
    references: [admins.id],
  }),
  activities: many(crmActivities),
  notes: many(crmNotes),
  tasks: many(crmTasks),
}));

export const crmActivityRelations = relations(crmActivities, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [crmActivities.workspaceId],
    references: [workspaces.id],
  }),
  contact: one(crmContacts, {
    fields: [crmActivities.contactId],
    references: [crmContacts.id],
  }),
  deal: one(crmDeals, {
    fields: [crmActivities.dealId],
    references: [crmDeals.id],
  }),
}));

export const crmNoteRelations = relations(crmNotes, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [crmNotes.workspaceId],
    references: [workspaces.id],
  }),
  contact: one(crmContacts, {
    fields: [crmNotes.contactId],
    references: [crmContacts.id],
  }),
  deal: one(crmDeals, {
    fields: [crmNotes.dealId],
    references: [crmDeals.id],
  }),
}));

export const crmTaskRelations = relations(crmTasks, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [crmTasks.workspaceId],
    references: [workspaces.id],
  }),
  assignee: one(admins, {
    fields: [crmTasks.assigneeId],
    references: [admins.id],
  }),
  contact: one(crmContacts, {
    fields: [crmTasks.contactId],
    references: [crmContacts.id],
  }),
  deal: one(crmDeals, {
    fields: [crmTasks.dealId],
    references: [crmDeals.id],
  }),
}));

export const crmApiKeyRelations = relations(crmApiKeys, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [crmApiKeys.workspaceId],
    references: [workspaces.id],
  }),
}));
