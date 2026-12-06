# SAMIRA v2.0 Architecture

## 1. Security & Access Control
- **Auth.js v5 JWT Sessions** with fail-closed DB-backed login throttling (`src/auth.ts`) and IP + email rate limiting on `/api/auth/register` (`src/lib/validation.ts`).
- **Workspace Isolation**: Strict `personal` vs `business` filtering across conversations, memories, knowledge docs, tasks, and agent permissions (`src/lib/agents/selector.ts`).
- **Action Guardian (`src/lib/guardian/engine.ts`)**: Atomic `pending` -> `approved`/`rejected` claim (`executionStatus = "executing"`) before any side effect runs, preventing race conditions and duplicate execution.

## 2. Sequential Workflow Execution Engine (`src/lib/workflows/`)
- `runner.ts`: Pure sequential step executor with per-step timeouts, retries, structured `stepResults`, and explicit failure for unconfigured connectors.
- `engine.ts`: Atomically claims `workflow_runs`, executes internal DB/briefing handlers, persists logs & step results, and integrates directly with Action Guardian approvals.

## 3. AI & Memory Architecture
- **Atomic Quota Reservation (`src/lib/ai/circuit-breaker.ts`)**: Single-statement `INSERT ... SELECT ... WHERE` reservation prevents concurrent requests from exceeding `SAMIRA_DAILY_TOKEN_LIMIT`.
- **Smart Brain Router (`src/lib/brain/router.ts`)**: Classifies prompts into `fast` vs `reasoning` tiers and selectively injects context.
- **Controlled Memory (`src/lib/memory/engine.ts`)**: Workspace-isolated `pgvector` retrieval filtered by `reviewStatus = "approved"`, prioritized by `isPinned`, with user review, edit, approval, pinning, and deletion in `/dashboard/memory`.
