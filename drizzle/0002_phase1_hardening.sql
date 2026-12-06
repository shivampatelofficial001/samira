-- Phase 1 Hardening: crash recovery timestamps, atomic rate_limits table, and composite indexes.

ALTER TABLE "action_approvals"
  ADD COLUMN IF NOT EXISTS "execution_started_at" timestamp;

ALTER TABLE "workflow_runs"
  ADD COLUMN IF NOT EXISTS "started_at" timestamp,
  ADD COLUMN IF NOT EXISTS "heartbeat_at" timestamp,
  ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp;

CREATE TABLE IF NOT EXISTS "rate_limits" (
  "key" text PRIMARY KEY NOT NULL,
  "window_start" timestamp DEFAULT now() NOT NULL,
  "count" integer DEFAULT 1 NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_conversations_user_ws" ON "conversations" ("user_id", "workspace_type", "updated_at");
CREATE INDEX IF NOT EXISTS "idx_messages_conv_created" ON "messages" ("conversation_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_tasks_user_ws_status" ON "tasks" ("user_id", "workspace_type", "status");
CREATE INDEX IF NOT EXISTS "idx_approvals_user_ws_status" ON "action_approvals" ("user_id", "workspace_type", "approval_status");
CREATE INDEX IF NOT EXISTS "idx_workflow_runs_user_status" ON "workflow_runs" ("user_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "idx_knowledge_user_ws" ON "knowledge_docs" ("user_id", "workspace_type", "updated_at");
CREATE INDEX IF NOT EXISTS "idx_agent_exec_user_ws" ON "agent_executions" ("user_id", "workspace_type", "created_at");
