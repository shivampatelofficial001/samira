# SAMIRA v2.0 — Operational Runbooks

## 1. Neon PostgreSQL + pgvector Backup & Restore
- Backup: Create a branch snapshot in Neon Console before migrations, or run `pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f samira-backup.dump`.
- Restore: Switch Vercel `DATABASE_URL` to a pre-incident Neon branch (Point-in-Time Restore) and redeploy, or run `pg_restore --no-owner --no-acl --clean --if-exists -d "$TARGET_DATABASE_URL" samira-backup.dump`.
- Verify: `TEST_DATABASE_URL="$TARGET_DATABASE_URL" npm test` and check `/api/diagnostics?probe=1` (`database.healthy: true`).

## 2. AI Provider Outage & Failover
- Check `/api/diagnostics?probe=1` (owner-only) for `cloudflare`, `google`, and `groq`.
- Rotate invalid keys in Vercel Environment Variables and redeploy.
- Override models without code changes via `GEMINI_MODEL_ID`, `GROQ_FAST_MODEL_ID`, or `GROQ_REASONING_MODEL_ID`.
- Switch primary provider via `SAMIRA_DEFAULT_PROVIDER` in Vercel Production env vars, then redeploy.

## 3. Daily AI Token Quota Exhaustion
- Check `ai.usedToday` vs `ai.limit` (default 100,000/day, resets at IST midnight) in `/api/diagnostics`.
- Inspect `recentAgents` for runaway errors/loops and pause offending workflows.
- Never disable atomic reservation checks in production.

## 4. User Lockout & Password Recovery
- Rate-limit lockouts are fail-closed (DB-backed); review `AUTH_LOGIN_FAILED` in `recentAudits` and wait for window expiry.
- Logged-in users change passwords in **Settings -> Password & Security** (min 12 chars, bcrypt cost 12).
- Emergency owner recovery: update `password_hash` (bcrypt cost 12) directly in Neon SQL Editor and rotate `AUTH_SECRET`.
