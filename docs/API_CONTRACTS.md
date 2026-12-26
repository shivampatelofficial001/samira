# SAMIRA v2.0 — Complete API Route Inventory (34 routes)

| Route | Auth | Rate Limit |
| --- | --- | --- |
| `/api/activity` | Session | No |
| `/api/agents` | Session | No |
| `/api/ai/status` | Owner | No |
| `/api/approvals` | Owner | No |
| `/api/approvals/[id]` | Owner | No |
| `/api/approvals/[id]/rollback` | Owner | No |
| `/api/auth/[...nextauth]` | Public | No |
| `/api/auth/register` | Public | Yes |
| `/api/briefing` | Session | No |
| `/api/chat` | Session | Yes |
| `/api/conversations` | Session | No |
| `/api/conversations/[id]` | Session | No |
| `/api/diagnostics` | Owner | No |
| `/api/email/send` | Owner | Yes |
| `/api/export` | Session | No |
| `/api/github/repo` | Owner | No |
| `/api/health` | Public | No |
| `/api/health/ready` | Owner | No |
| `/api/knowledge` | Session | No |
| `/api/knowledge/[id]` | Session | No |
| `/api/memories` | Session | No |
| `/api/memories/[id]` | Session | No |
| `/api/projects` | Session | No |
| `/api/projects/[id]` | Session | No |
| `/api/settings` | Session | No |
| `/api/settings/access` | Owner | No |
| `/api/settings/password` | Session | No |
| `/api/tasks` | Session | No |
| `/api/tasks/[id]` | Session | No |
| `/api/voice/speak` | Session | Yes |
| `/api/voice/transcribe` | Session | Yes |
| `/api/workflows` | Session | No |
| `/api/workflows/[id]/cancel` | Session | No |
| `/api/workflows/[id]/run` | Session | No |

## Dependency Tracking (F-07)
- `next-auth@5.0.0-beta.32` pinned until Auth.js v5 stable releases.
