import { checkDbRateLimit, extractClientIp } from "@/lib/validation";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { rollbackGuardedAction } from "@/lib/guardian/engine";
import { isOwnerSession, isValidUuid } from "@/lib/validation";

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
    return NextResponse.json({ error: "Invalid approval ID." }, { status: 400 });
  }

  const result = await rollbackGuardedAction({
    userId: session.user.id,
    approvalId: id,
    isOwner: isOwnerSession(session),
  });

  if (!result) {
    return NextResponse.json({ error: "Approval not found." }, { status: 404 });
  }

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ approval: result.approval });
}
