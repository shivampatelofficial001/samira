# Changelog

All notable changes to SAMIRA are documented here.

## [2.0.0] - 2026-12-06
### Security & Reliability
- Implemented atomic `pending` -> `approved`/`rejected` claim in `src/lib/guardian/engine.ts` before executing tasks or workflows, eliminating approval race conditions.
- Built real sequential Workflow Execution Engine (`src/lib/workflows/runner.ts`, `src/lib/workflows/engine.ts`) with per-step logs, `stepResults`, retries, timeouts, and safe failure states.
- Wired Action Guardian `workflow_run` approvals to execute the real workflow engine.
- Eliminated fail-open behavior in `checkDbRateLimit` (`src/lib/validation.ts`) and `isLoginThrottled` (`src/auth.ts`); added IP + email throttling in `/api/auth/register`.
- Implemented concurrency-safe atomic token quota reservation in `src/lib/ai/circuit-breaker.ts` and `/api/chat`.
- Minimized public `/api/health` output; detailed diagnostics require authentication.
- Added rate limiting, audit logging, and sanitized error handling to `/api/voice/transcribe`, plus `ILIKE` wildcard escaping in memory and knowledge search.
- Added idempotent SQL migration in `drizzle/0001_samira_v2_reliability.sql`.

### Intelligence & UI
- Added `isPinned` and `reviewStatus` controls to Memory Center (`/dashboard/memory` & `/api/memories/[id]`).
- Added `.txt`/`.md`/`.json` document upload to Knowledge Center (`/dashboard/knowledge`).
- Added Activity Center (`/dashboard/activity` & `/api/activity`).
- Redesigned UI with Deep Navy (`#0B1C30`), Royal Blue (`#0051DF`), Champagne Gold (`#C9A24B`), Soft Lavender (`#F4EEFF`), and Clean Surface (`#F8FAFD`), collapsible desktop sidebar, and Android-optimized mobile navigation.
