# Changelog

All notable changes to Samira will be documented in this file.

## [0.3.0] - 2026-12-03
### Added
- Designed Apple/Linear-inspired light-first UI shell (`src/components/shell/AppShell.tsx`) with desktop sidebar and floating mobile bottom dock.
- Built protected Command Center pages: Overview (`/dashboard`), Samira Chat (`/dashboard/chat`), Personal Workspace (`/dashboard/personal`), Alphabet Infosystems Business Workspace (`/dashboard/business`), Alerts (`/dashboard/notifications`), and Settings (`/dashboard/settings`).
- Added segmented pill controls and quick-prompt chips for Personal/Business context and Gujarati/Hindi/English selection.

## [0.2.0] - 2026-12-03
### Added
- Connected Neon PostgreSQL via `@neondatabase/serverless` and Drizzle ORM.
- Added Auth.js v5 with `bcryptjs` credentials auth, JWT sessions, and protected route middleware.
- Added `POST /api/auth/register`, `/login`, `/register`, and security audit logging (`audit_logs`).

## [0.1.0] - 2026-12-03
### Added
- Initialized clean Next.js 16.5.0 + TypeScript + Tailwind CSS project with `--webpack` support for Android Termux.
