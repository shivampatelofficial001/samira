import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { agentExecutions } from "@/db/schema";
import { listAllAgents } from "@/lib/agents/registry";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const executions = await db
    .select()
    .from(agentExecutions)
    .where(eq(agentExecutions.userId, session.user.id))
    .orderBy(desc(agentExecutions.createdAt))
    .limit(15);

  return NextResponse.json({
    agents: listAllAgents(),
    executions,
  });
}
