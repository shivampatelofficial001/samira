import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { generateDailyBriefing } from "@/lib/proactive/briefing";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const ws = searchParams.get("workspace");
  const workspaceType =
    ws === "personal" || ws === "business" ? ws : undefined;

  const briefing = await generateDailyBriefing(session.user.id, workspaceType);
  return NextResponse.json({ briefing });
}
