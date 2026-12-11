import {
  pgTable,
  text,
  timestamp,
  integer,
  primaryKey,
  uuid,
  jsonb,
  vector,
  boolean,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  passwordHash: text("password_hash"),
  role: text("role").notNull().default("user"),
  preferredLanguage: text("preferred_language").notNull().default("gu"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  ]
);

export const sessions = pgTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationTokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (verificationToken) => [
    primaryKey({
      columns: [verificationToken.identifier, verificationToken.token],
    }),
  ]
);

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(), // "personal" | "business"
  description: text("description"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  workspaceType: text("workspace_type"),
  action: text("action").notNull(),
  resource: text("resource"),
  status: text("status").notNull(), // "success" | "denied" | "error"
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const conversations = pgTable("conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("personal"),
  language: text("language").notNull().default("gu"),
  title: text("title").notNull().default("New Conversation"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "user" | "assistant" | "system"
  content: text("content").notNull(),
  provider: text("provider"),
  model: text("model"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const aiUsageLogs = pgTable("ai_usage_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  promptTokens: integer("prompt_tokens").notNull().default(0),
  completionTokens: integer("completion_tokens").notNull().default(0),
  totalTokens: integer("total_tokens").notNull().default(0),
  status: text("status").notNull().default("completed"), // "reserved" | "completed" | "released"
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const memories = pgTable("memories", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("personal"), // "personal" | "business"
  category: text("category").notNull().default("preference"), // "preference" | "decision" | "project" | "business" | "relationship" | "fact"
  title: text("title").notNull(),
  content: text("content").notNull(),
  importance: integer("importance").notNull().default(3), // 1-5
  isPinned: boolean("is_pinned").notNull().default(false),
  reviewStatus: text("review_status").notNull().default("approved"), // "approved" | "pending_review" | "rejected"
  sourceConversationId: uuid("source_conversation_id").references(
    () => conversations.id,
    { onDelete: "set null" }
  ),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  embedding: vector("embedding", { dimensions: 768 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const agentExecutions = pgTable("agent_executions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  conversationId: uuid("conversation_id").references(() => conversations.id, {
    onDelete: "set null",
  }),
  workspaceType: text("workspace_type").notNull(),
  agentId: text("agent_id").notNull(),
  agentName: text("agent_name").notNull(),
  intent: text("intent").notNull(),
  permissionsUsed: jsonb("permissions_used").$type<string[]>().notNull(),
  status: text("status").notNull().default("completed"), // "completed" | "blocked" | "error"
  durationMs: integer("duration_ms").notNull().default(0),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("personal"), // "personal" | "business"
  title: text("title").notNull(),
  description: text("description"),
  priority: text("priority").notNull().default("medium"), // "low" | "medium" | "high"
  status: text("status").notNull().default("pending"), // "pending" | "in_progress" | "completed"
  dueAt: timestamp("due_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const actionApprovals = pgTable("action_approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("personal"),
  actionType: text("action_type").notNull(),
  title: text("title").notNull(),
  riskLevel: text("risk_level").notNull().default("medium"), // "low" | "medium" | "high" | "critical"
  previewPayload: jsonb("preview_payload")
    .$type<Record<string, unknown>>()
    .notNull(),
  approvalStatus: text("approval_status").notNull().default("pending"), // "pending" | "approved" | "rejected"
  executionStatus: text("execution_status").notNull().default("queued"), // "queued" | "executed" | "failed" | "rolled_back"
  rollbackData: jsonb("rollback_data").$type<Record<string, unknown>>(),
  decidedAt: timestamp("decided_at", { mode: "date" }),
  executionStartedAt: timestamp("execution_started_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const workflows = pgTable("workflows", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("business"),
  name: text("name").notNull(),
  triggerType: text("trigger_type").notNull().default("manual"), // "manual" | "scheduled"
  steps: jsonb("steps").$type<Array<Record<string, unknown>>>().notNull(),
  requiresApproval: integer("requires_approval").notNull().default(1), // 1 = true, 0 = false
  enabled: integer("enabled").notNull().default(1),
  lastRunAt: timestamp("last_run_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const workflowRuns = pgTable("workflow_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  workflowId: uuid("workflow_id")
    .notNull()
    .references(() => workflows.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending_approval"), // "pending_approval" | "running" | "completed" | "failed"
  attemptCount: integer("attempt_count").notNull().default(1),
  logs: jsonb("logs").$type<string[]>().notNull(),
  stepResults: jsonb("step_results")
    .$type<
      Array<{
        stepIndex: number;
        name: string;
        type: string;
        status: "completed" | "failed" | "skipped";
        attempts: number;
        durationMs: number;
        output?: string;
        error?: string;
      }>
    >()
    .notNull()
    .default([]),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at", { mode: "date" }),
  heartbeatAt: timestamp("heartbeat_at", { mode: "date" }),
  cancelledAt: timestamp("cancelled_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { mode: "date" }),
});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("business"),
  name: text("name").notNull(),
  serviceLine: text("service_line").notNull().default("SaaS Products"),
  clientName: text("client_name"),
  status: text("status").notNull().default("active"), // "planning" | "active" | "review" | "completed"
  githubRepo: text("github_repo"), // e.g. "shivampatelofficial001/samira"
  summary: text("summary"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const knowledgeDocs = pgTable("knowledge_docs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceType: text("workspace_type").notNull().default("business"),
  category: text("category").notNull().default("technical"), // "technical" | "business" | "project_note" | "reference"
  title: text("title").notNull(),
  content: text("content").notNull(),
  embedding: vector("embedding", { dimensions: 768 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { mode: "date" }).defaultNow().notNull(),
  count: integer("count").notNull().default(1),
});
