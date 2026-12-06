import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { agentExecutions, auditLogs, workflowRuns } from "@/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [audits, executions, runs] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        resource: auditLogs.resource,
        status: auditLogs.status,
        workspaceType: auditLogs.workspaceType,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(eq(auditLogs.userId, userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(30),
    db
      .select({
        id: agentExecutions.id,
        agentId: agentExecutions.agentId,
        agentName: agentExecutions.agentName,
        intent: agentExecutions.intent,
        workspaceType: agentExecutions.workspaceType,
        status: agentExecutions.status,
        durationMs: agentExecutions.durationMs,
        createdAt: agentExecutions.createdAt,
      })
      .from(agentExecutions)
      .where(eq(agentExecutions.userId, userId))
      .orderBy(desc(agentExecutions.createdAt))
      .limit(20),
    db
      .select({
        id: workflowRuns.id,
        workflowId: workflowRuns.workflowId,
        status: workflowRuns.status,
        errorMessage: workflowRuns.errorMessage,
        createdAt: workflowRuns.createdAt,
        completedAt: workflowRuns.completedAt,
      })
      .from(workflowRuns)
      .where(eq(workflowRuns.userId, userId))
      .orderBy(desc(workflowRuns.createdAt))
      .limit(15),
  ]);

  return NextResponse.json({
    audits,
    executions,
    workflowRuns: runs,
  });
}
