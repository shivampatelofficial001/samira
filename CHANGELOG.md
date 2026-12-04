# Changelog

All notable changes to Samira will be documented in this file.

## [0.8.0] - 2026-12-04
### Added
- Built modular Voice Engine (`src/lib/voice/engine.ts`) with Gujarati (`gu-IN`), Hindi (`hi-IN`), and English (`en-IN`) STT/TTS and voice command parsing.
- Added `/api/voice/transcribe` server fallback using Cloudflare Workers AI (`@cf/openai/whisper`).
- Integrated Mic input, Auto-Speak toggle, and per-message TTS into `/dashboard/chat`.

## [0.7.0] - 2026-12-04
### Added
- Added `tasks`, `action_approvals`, `workflows`, `workflow_runs`, Task Board, and Action Guardian Approval Center.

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
