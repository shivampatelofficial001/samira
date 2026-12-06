-- Safe, idempotent migration for SAMIRA v2.0 reliability, quota reservation, memory controls, and workflow step logs.
-- Preserves all existing user accounts, workspaces, conversations, tasks, memories, and settings.

ALTER TABLE "ai_usage_logs"
  ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'completed';

ALTER TABLE "memories"
  ADD COLUMN IF NOT EXISTS "is_pinned" boolean NOT NULL DEFAULT false;

ALTER TABLE "memories"
  ADD COLUMN IF NOT EXISTS "review_status" text NOT NULL DEFAULT 'approved';

ALTER TABLE "workflow_runs"
  ADD COLUMN IF NOT EXISTS "step_results" jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "workflow_runs"
  ADD COLUMN IF NOT EXISTS "error_message" text;

CREATE INDEX IF NOT EXISTS "idx_ai_usage_user_created_status"
  ON "ai_usage_logs" ("user_id", "created_at", "status");

CREATE INDEX IF NOT EXISTS "idx_memories_user_workspace_review"
  ON "memories" ("user_id", "workspace_type", "review_status", "is_pinned");

CREATE INDEX IF NOT EXISTS "idx_audit_logs_action_ip_created"
  ON "audit_logs" ("action", "ip_address", "created_at");
