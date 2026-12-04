import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getAvailableProviders, type AIProviderName } from "@/lib/ai/provider";
import { checkDailyTokenBudget } from "@/lib/ai/circuit-breaker";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const providers = getAvailableProviders();
  const budget = await checkDailyTokenBudget(session.user.id);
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
    warning80: budget.warning80,
  });
}
