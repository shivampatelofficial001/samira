import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { proposeGuardedAction } from "@/lib/guardian/engine";
import {
  checkAtomicRateLimit,
  isOwnerSession,
  parseJsonBody,
} from "@/lib/validation";

const sendEmailSchema = z.object({
  to: z.string().trim().email().max(160),
  subject: z.string().trim().min(2).max(180),
  text: z.string().trim().min(2).max(5000),
  workspaceType: z.enum(["personal", "business"]).default("business"),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isOwnerSession(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const allowed = await checkAtomicRateLimit({
    key: `email:queue:${session.user.id}`,
    maxAttempts: 15,
    windowSeconds: 15 * 60,
  });
  if (!allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const parsed = await parseJsonBody(request, sendEmailSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const { to, subject, text, workspaceType } = parsed.data;
  const created = await proposeGuardedAction({
    userId: session.user.id,
    workspaceType,
    actionType: "send_email",
    title: `Send Email to ${to}: ${subject}`,
    previewPayload: { to, subject, text },
  });

  return NextResponse.json({
    queued: true,
    approvalId: created.id,
    message: "Email queued in Action Guardian for your approval.",
  });
}
