# Changelog

All notable changes to Samira will be documented in this file.

## [0.2.0] - 2026-12-03
### Added
- Connected Neon PostgreSQL via `@neondatabase/serverless` and Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`).
- Added Auth.js v5 (`next-auth@beta`) with `bcryptjs` credentials auth, JWT sessions, and protected route middleware (`src/auth.ts`, `src/auth.config.ts`, `src/middleware.ts`).
- Added registration endpoint (`POST /api/auth/register`) creating default Personal and Alphabet Infosystems Business workspaces.
- Added security audit logging (`src/lib/audit.ts`) recording `AUTH_REGISTER`, `AUTH_LOGIN`, `AUTH_LOGIN_FAILED`, and `AUTH_LOGOUT`.
- Built light-first `/login`, `/register`, and protected `/dashboard` pages.

## [0.1.0] - 2026-12-03
### Added
- Initialized clean Next.js 16.5.0 + TypeScript + Tailwind CSS project in `~/projects/samira`.
- Configured `--webpack` flags in `package.json` for Android Termux (`android/arm64`) compatibility.
- Added `typecheck` script (`tsc --noEmit`).
- Created `.env.example`, `ARCHITECTURE.md`, `CHANGELOG.md`, and `PROGRESS.md`.
