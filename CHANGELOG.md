# Changelog

All notable changes to Samira will be documented in this file.

## [0.6.0] - 2026-12-04
### Added
- Built 8-Agent Registry (`src/lib/agents/registry.ts`) with workspace boundaries and least-privilege permissions.
- Added Central Orchestrator (`src/lib/agents/orchestrator.ts`) for intent routing, access control, and execution tracing.
- Added `agent_executions` table, `GET /api/agents`, and `/dashboard/agents` Agent Mesh Monitor UI.
- Wired Orchestrator into `/api/chat` with `X-Samira-Agent-Name` header and added 3s timeout on embeddings (`src/lib/memory/embeddings.ts`).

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
