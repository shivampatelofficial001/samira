# SAMIRA v2.0 — API Route Inventory & Dependency Tracking

## Auth Legend
- **Public:** No session required (minimal output or invite-only/rate-limited).
- **Session:** Requires authenticated `auth()` session (`401` otherwise).
- **Owner:** Requires `isOwnerSession(session)` (`403` otherwise).

## Core API Routes
| Route | Auth | Purpose |
| --- | --- | --- |
| `/api/health` | Public | Minimal uptime check |
| `/api/auth/[...nextauth]` | Public | Auth.js v5 JWT login/session handlers |
| `/api/auth/register` | Public | Invite-only (`ALLOWED_EMAILS`), DB rate-limited |
| `/api/diagnostics` | Owner | DB health, live AI probe (`?probe=1`), audits |
| `/api/ai/status` | Session (Owner extras) | Quota/status (`breakdown`/`integrations` owner-only) |
| `/api/chat` | Session | Streaming AI chat + tool-calling + failover |
| `/api/conversations` | Session | Persistent chat history list/delete (limit 100) |
| `/api/tasks` | Session | Personal/business task CRUD |
| `/api/memories` | Session | Workspace-isolated pgvector memory CRUD |
| `/api/workflows` | Session | Sequential workflow engine + execution |
| `/api/guardian` | Session / Owner | Atomic `pending -> executing` approvals |
| `/api/settings/password` | Session | Change password (bcrypt-12, min 12 chars) |

## Dependency Tracking (F-07)
- `next-auth@5.0.0-beta.32` is pinned on beta channel until Auth.js v5 GA/stable ships.
- Upgrade checklist on v5 stable: verify `@auth/drizzle-adapter` compatibility, run `npm test && npm run typecheck && npm run build`, verify login + CSP nonce + `nodemailer` CVE status.
