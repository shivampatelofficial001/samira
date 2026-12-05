import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { decideGuardedAction } from "@/lib/guardian/engine";
import { isValidUuid, parseJsonBody } from "@/lib/validation";

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export async function PATCH(
  request: Request,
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

  const parsed = await parseJsonBody(request, decisionSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const updated = await decideGuardedAction({
    userId: session.user.id,
    approvalId: id,
    decision: parsed.data.decision,
  });

  if (!updated) {
    return NextResponse.json({ error: "Approval not found." }, { status: 404 });
  }

  return NextResponse.json({ approval: updated });
}
