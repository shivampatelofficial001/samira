# Changelog

All notable changes to Samira will be documented in this file.

## [0.7.0] - 2026-12-04
### Added
- Added `tasks`, `action_approvals`, `workflows`, and `workflow_runs` tables in `src/db/schema.ts`.
- Built Action Guardian risk classification and dry-run approval engine (`src/lib/guardian/engine.ts`).
- Added `/api/tasks`, `/api/tasks/[id]`, `/api/approvals`, and `/api/approvals/[id]` endpoints with audit logging.
- Built `WorkspaceTaskBoard` for Personal & Business workspaces and Action Guardian Approval Center in `/dashboard/notifications`.

## [0.6.0] - 2026-12-04
### Added
- Built 8-Agent Registry, Central Orchestrator, `agent_executions`, `/api/agents`, and `/dashboard/agents`.

## [0.5.0] - 2026-12-04
### Added
- Enabled `pgvector`, `memories` table, semantic retrieval, and `/dashboard/memory` Inspector UI.

## [0.4.0] - 2026-12-04
### Added
- Built provider-agnostic AI abstraction (Cloudflare Workers AI, Gemini, Groq, OpenAI), token circuit breaker, and streaming `/api/chat`.

## [0.3.0] - 2026-12-03
### Added
- Designed Apple/Linear-inspired light-first Command Center (`AppShell.tsx`) and dashboard pages.

## [0.2.0] - 2026-12-03
### Added
- Connected Neon PostgreSQL via Drizzle ORM, Auth.js v5, and security audit logging.

## [0.1.0] - 2026-12-03
### Added
- Initialized clean Next.js 16.5.0 + TypeScript + Tailwind CSS project for Android Termux.
