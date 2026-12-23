import { sql } from "drizzle-orm";
import { db } from "@/db";

export interface SignupAccessState {
  openRegistration: boolean;
  invitedEmails: Array<{ email: string; createdAt: string }>;
  envAllowlist: string[];
}

export async function ensureSignupTables(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "app_settings" (
      "key" text PRIMARY KEY,
      "value" text NOT NULL,
      "updated_at" timestamp with time zone NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "invited_emails" (
      "email" text PRIMARY KEY,
      "added_by" text,
      "created_at" timestamp with time zone NOT NULL DEFAULT now()
    )
  `);
}

export function getEnvAllowlist(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function getSignupAccessState(): Promise<SignupAccessState> {
  await ensureSignupTables();

  const [settingRes, invitesRes] = await Promise.all([
    db.execute(sql`
      SELECT "value" FROM "app_settings" WHERE "key" = 'open_registration' LIMIT 1
    `),
    db.execute(sql`
      SELECT "email", "created_at" FROM "invited_emails" ORDER BY "created_at" DESC
    `),
  ]);

  const settingRow = settingRes.rows?.[0] as { value?: string } | undefined;
  const openRegistration = settingRow?.value === "true";

  const invitedEmails = (invitesRes.rows ?? []).map((r) => {
    const row = r as { email: string; created_at: string | Date };
    return {
      email: String(row.email).toLowerCase(),
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at),
    };
  });

  return {
    openRegistration,
    invitedEmails,
    envAllowlist: getEnvAllowlist(),
  };
}

export async function setOpenRegistration(enabled: boolean): Promise<void> {
  await ensureSignupTables();
  const val = enabled ? "true" : "false";
  await db.execute(sql`
    INSERT INTO "app_settings" ("key", "value", "updated_at")
    VALUES ('open_registration', ${val}, now())
    ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updated_at" = now()
  `);
}

export async function addInvitedEmail(email: string, addedBy: string): Promise<void> {
  await ensureSignupTables();
  const normalized = email.trim().toLowerCase();
  await db.execute(sql`
    INSERT INTO "invited_emails" ("email", "added_by")
    VALUES (${normalized}, ${addedBy})
    ON CONFLICT ("email") DO NOTHING
  `);
}

export async function removeInvitedEmail(email: string): Promise<void> {
  await ensureSignupTables();
  const normalized = email.trim().toLowerCase();
  await db.execute(sql`
    DELETE FROM "invited_emails" WHERE "email" = ${normalized}
  `);
}

export async function isEmailAllowedHybrid(
  email: string,
  existingUserCount: number
): Promise<boolean> {
  if (existingUserCount === 0) return true;

  const normalized = email.trim().toLowerCase();
  const envAllowlist = getEnvAllowlist();
  if (envAllowlist.includes(normalized)) return true;

  const state = await getSignupAccessState();
  if (state.openRegistration) return true;

  return state.invitedEmails.some((item) => item.email === normalized);
}
