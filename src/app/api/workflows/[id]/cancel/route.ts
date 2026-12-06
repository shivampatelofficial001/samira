import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { workflowRuns } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { isValidUuid } from "@/lib/validation";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid workflow ID." }, { status: 400 });
  }

  const [latestRun] = await db
    .select()
    .from(workflowRuns)
    .where(
      and(
        eq(workflowRuns.workflowId, id),
        eq(workflowRuns.userId, session.user.id),
        inArray(workflowRuns.status, ["pending_approval", "queued", "running"])
      )
    )
    .orderBy(desc(workflowRuns.createdAt))
    .limit(1);

  if (!latestRun) {
    return NextResponse.json(
      { error: "No active run found to cancel." },
      { status: 404 }
    );
  }

  const [cancelled] = await db
    .update(workflowRuns)
    .set({
      status: "cancelled",
      cancelledAt: new Date(),
      completedAt: new Date(),
      errorMessage: "Cancelled by user.",
    })
    .where(eq(workflowRuns.id, latestRun.id))
    .returning();

  await recordAuditLog({
    userId: session.user.id,
    action: "WORKFLOW_RUN_CANCELLED",
    resource: `workflow:${id}:run:${latestRun.id}`,
    status: "success",
  });

  return NextResponse.json({ run: cancelled });
}
