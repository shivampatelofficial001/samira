# Samira - System Architecture

## 1. Overview
Samira is a modular Personal and Business AI Operating System built for Shivam Patel (Founder, Alphabet Infosystems). It supports Personal and Business workspaces with strict permission boundaries, multilingual support (Gujarati, Hindi, English), and approval-gated actions.

## 2. Technology Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/postcss`)
- **Backend:** Next.js Server-Side Route Handlers & Server Actions
- **Database:** Neon PostgreSQL (`@neondatabase/serverless` + `pgvector`) & Drizzle ORM
- **Authentication:** Auth.js v5 (`next-auth@beta`) with `@auth/drizzle-adapter` & `bcryptjs`
- **AI Layer:** Provider-agnostic AI SDK abstraction [Planned: Phase 04]
- **Deployment:** Vercel (Production), Android Termux (Development with `--webpack`)

## 3. Security Principles
- No secret keys in `NEXT_PUBLIC_*` variables or frontend code.
- Strict session & `userId` ownership checks on all database queries.
- Action Guardian approval gate for external/high-risk mutations.
- Full audit logging for sensitive actions.
