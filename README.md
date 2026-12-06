# SAMIRA — Personal & Business AI Operating System (v2.0.0)

SAMIRA is a security-first, multilingual (Gujarati, Hindi, English) Personal and Business AI Operating System built for **Shivam Patel** and **Alphabet Infosystems**.

## Stack
- **Framework**: Next.js 16.5 (App Router, Webpack build for Termux/ARM64 compatibility)
- **UI**: React 19, TypeScript, Tailwind CSS v4
- **Database**: Neon PostgreSQL + Drizzle ORM + `pgvector` (768-dim embeddings)
- **Authentication**: Auth.js v5 (`next-auth@beta`), bcryptjs (cost 12), invite-only signup (`ALLOWED_EMAILS`)
- **AI**: Vercel AI SDK (`ai@7`) supporting Cloudflare Workers AI, Google Gemini, Groq, and OpenAI

## Setup & Migrations
1. Copy `.env.example` to `.env.local` and configure `DATABASE_URL`, `AUTH_SECRET`, `ALLOWED_EMAILS`, and at least one AI provider key.
2. Install dependencies: `npm install`
3. Apply safe incremental migrations (preserves existing data):
   - Run `psql "$DATABASE_URL" -f drizzle/0001_samira_v2_reliability.sql` or `npx drizzle-kit push`
4. Run verification:
   - `npm test`
   - `npm run typecheck`
   - `npm run lint`
   - `npm run build`
