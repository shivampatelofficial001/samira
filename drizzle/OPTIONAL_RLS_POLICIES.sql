-- Optional Defense-in-Depth Row-Level Security (RLS) Template for Neon PostgreSQL (F-03)
-- IMPORTANT: Do NOT run on production until the app sets `SET LOCAL app.current_user_id = '<uuid>';`
-- inside every authenticated DB transaction.

-- Example policies for user-scoped tables:
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY memories_user_isolation ON memories
  USING (user_id::text = current_setting('app.current_user_id', true));

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_user_isolation ON conversations
  USING (user_id::text = current_setting('app.current_user_id', true));

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY tasks_user_isolation ON tasks
  USING (user_id::text = current_setting('app.current_user_id', true));

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_logs_user_isolation ON audit_logs
  USING (user_id::text = current_setting('app.current_user_id', true));
