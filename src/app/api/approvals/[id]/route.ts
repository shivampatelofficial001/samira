import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { decideGuardedAction } from "@/lib/guardian/engine";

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
  const body = await request.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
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
