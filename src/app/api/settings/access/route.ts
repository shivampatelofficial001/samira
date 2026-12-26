import { checkDbRateLimit, extractClientIp } from "@/lib/validation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { recordAuditLog } from "@/lib/audit";
import {
  addInvitedEmail,
  getSignupAccessState,
  removeInvitedEmail,
  setOpenRegistration,
} from "@/lib/auth/signup-access";
import { isOwnerSession, parseJsonBody } from "@/lib/validation";

const toggleSchema = z.object({
  openRegistration: z.boolean(),
});

const emailSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
});

async function requireOwner() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (!isOwnerSession(session)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { session };
}

export async function GET() {
  const check = await requireOwner();
  if ("error" in check) return check.error;

  const state = await getSignupAccessState();
  return NextResponse.json(state);
}

export async function PATCH(request: Request) {
  const rlOk = await checkDbRateLimit({ action: ["SETTINGS_ACCESS_MUTATE"], ipAddress: extractClientIp(request), maxAttempts: 20, windowMinutes: 15 });
  if (!rlOk) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const check = await requireOwner();
  if ("error" in check) return check.error;

  const parsed = await parseJsonBody(request, toggleSchema);
  if ("errorResponse" in parsed) return parsed.errorResponse;

  await setOpenRegistration(parsed.data.openRegistration);
  await recordAuditLog({
    userId: check.session.user.id,
    action: "SETTINGS_OPEN_REGISTRATION_UPDATED",
    resource: "app_settings:open_registration",
    status: "success",
    metadata: { openRegistration: parsed.data.openRegistration },
  });

  const state = await getSignupAccessState();
  return NextResponse.json(state);
}

export async function POST(request: Request) {
  const check = await requireOwner();
  if ("error" in check) return check.error;

  const parsed = await parseJsonBody(request, emailSchema);
  if ("errorResponse" in parsed) return parsed.errorResponse;

  await addInvitedEmail(parsed.data.email, check.session.user.id);
  await recordAuditLog({
    userId: check.session.user.id,
    action: "INVITE_EMAIL_ADDED",
    resource: `invited_emails:${parsed.data.email}`,
    status: "success",
  });

  const state = await getSignupAccessState();
  return NextResponse.json(state, { status: 201 });
}

export async function DELETE(request: Request) {
  const check = await requireOwner();
  if ("error" in check) return check.error;

  const parsed = await parseJsonBody(request, emailSchema);
  if ("errorResponse" in parsed) return parsed.errorResponse;

  await removeInvitedEmail(parsed.data.email);
  await recordAuditLog({
    userId: check.session.user.id,
    action: "INVITE_EMAIL_REMOVED",
    resource: `invited_emails:${parsed.data.email}`,
    status: "success",
  });

  const state = await getSignupAccessState();
  return NextResponse.json(state);
}
