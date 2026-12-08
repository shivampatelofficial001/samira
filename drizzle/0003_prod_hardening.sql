CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_single_owner"
  ON "users" ("role")
  WHERE "role" = 'owner';

CREATE INDEX IF NOT EXISTS "idx_audit_logs_user_created"
  ON "audit_logs" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_projects_user_updated"
  ON "projects" ("user_id", "updated_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_workflows_user_created"
  ON "workflows" ("user_id", "created_at" DESC);
