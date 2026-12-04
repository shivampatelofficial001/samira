# Changelog

All notable changes to Samira will be documented in this file.

## [0.4.0] - 2026-12-04
### Added
- Built provider-agnostic AI abstraction (`src/lib/ai/provider.ts`) supporting Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`), Google Gemini, Groq, and OpenAI.
- Added daily token circuit breaker with 80% quota warning (`src/lib/ai/circuit-breaker.ts`) backed by `ai_usage_logs`.
- Added Gujarati / Hindi / English Language-Lock prompts (`src/lib/ai/prompts.ts`) with Personal & Alphabet Infosystems workspace context.
- Built streaming `POST /api/chat` and `GET /api/ai/status` with Neon PostgreSQL conversation persistence (`conversations`, `messages`).
- Connected `/dashboard/chat` UI to live AI streaming and React 19 ESLint-clean state updates.

## [0.3.0] - 2026-12-03
### Added
- Designed Apple/Linear-inspired light-first Command Center (`AppShell.tsx`) and dashboard pages.

## [0.2.0] - 2026-12-03
### Added
- Connected Neon PostgreSQL via Drizzle ORM, Auth.js v5, `/login`, `/register`, and security audit logging.

## [0.1.0] - 2026-12-03
### Added
- Initialized clean Next.js 16.5.0 + TypeScript + Tailwind CSS project for Android Termux.
