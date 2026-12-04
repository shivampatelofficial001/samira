# Changelog

All notable changes to Samira will be documented in this file.

## [0.5.0] - 2026-12-04
### Added
- Enabled `pgvector` extension in Neon PostgreSQL and added `memories` table (`vector(768)`).
- Built embedding generator (`src/lib/memory/embeddings.ts`) and semantic retrieval + selective importance extraction (`src/lib/memory/engine.ts`).
- Added `/api/memories` and `/api/memories/[id]` CRUD endpoints with `audit_logs` tracking.
- Integrated semantic memory retrieval into `/api/chat` and built `/dashboard/memory` Memory Inspector UI.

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
