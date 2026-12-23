import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isOwnerSession } from "@/lib/validation";
import { getAvailableProviders, type AIProviderName } from "@/lib/ai/provider";
import {
  checkDailyTokenBudget,
  getProviderUsageBreakdown,
} from "@/lib/ai/circuit-breaker";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const owner = isOwnerSession(session);
  const providers = getAvailableProviders();
  const [budget, breakdown] = await Promise.all([
    checkDailyTokenBudget(session.user.id),
    getProviderUsageBreakdown(session.user.id),
  ]);

  const envDefault = process.env.SAMIRA_DEFAULT_PROVIDER as
    | AIProviderName
    | undefined;
  const defaultProvider =
    envDefault && providers.includes(envDefault)
      ? envDefault
      : (providers[0] ?? "cloudflare");

  return NextResponse.json({
    providers,
    defaultProvider,
    usedToday: budget.usedToday,
    limit: budget.limit,
    remaining: budget.remaining,
    warning80: budget.warning80,
    ...(owner
      ? {
          emailConfigured: Boolean(
            (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) ||
              process.env.RESEND_API_KEY
          ),
          breakdown,
          integrations: {
            cloudflareConfigured: Boolean(
              process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
            ),
            googleConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY),
            groqConfigured: Boolean(process.env.GROQ_API_KEY),
            openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
            githubConfigured: Boolean(process.env.GITHUB_TOKEN),
            databaseConfigured: Boolean(process.env.DATABASE_URL),
          },
        }
      : {}),
  });
}
