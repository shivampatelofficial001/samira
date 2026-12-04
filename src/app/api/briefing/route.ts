import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { generateDailyBriefing } from "@/lib/proactive/briefing";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const briefing = await generateDailyBriefing(session.user.id);
  return NextResponse.json({ briefing });
}
