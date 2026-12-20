import { NextResponse } from "next/server";
import { and, desc, eq, lt } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { actionApprovals } from "@/db/schema";
import { proposeGuardedAction } from "@/lib/guardian/engine";
import { isOwnerSession, isSafeGithubRepo, parseJsonBody } from "@/lib/validation";

const proposeSchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("business"),
  actionType: z.string().min(2).max(80),
  title: z.string().min(2).max(200),
  previewPayload: z.record(z.string(), z.unknown()).default({}),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const staleCutoff = new Date(Date.now() - 5 * 60_000);
  await db
    .update(actionApprovals)
    .set({ executionStatus: "failed" })
    .where(
      and(
        eq(actionApprovals.userId, session.user.id),
        eq(actionApprovals.executionStatus, "executing"),
        lt(actionApprovals.executionStartedAt, staleCutoff)
      )
    );

  const rows = await db
    .select()
    .from(actionApprovals)
    .where(eq(actionApprovals.userId, session.user.id))
    .orderBy(desc(actionApprovals.createdAt))
    .limit(30);

  return NextResponse.json({ approvals: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, proposeSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const ownerOnlyActions = new Set(["send_email", "create_github_issue"]);
  if (ownerOnlyActions.has(parsed.data.actionType) && !isOwnerSession(session)) {
    return NextResponse.json(
      { error: "Owner role is required to propose this sensitive action." },
      { status: 403 }
    );
  }

  if (parsed.data.actionType === "create_github_issue") {
    const repo = String(parsed.data.previewPayload?.repo ?? "");
    if (!isSafeGithubRepo(repo)) {
      return NextResponse.json(
        { error: "Invalid GitHub repository format (expected owner/repo)." },
        { status: 400 }
      );
    }
  }

  const created = await proposeGuardedAction({
    userId: session.user.id,
    ...parsed.data,
  });

  return NextResponse.json({ approval: created }, { status: 201 });
}
