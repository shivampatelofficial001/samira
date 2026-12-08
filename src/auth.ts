import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { and, eq, gte, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { authConfig } from "@/auth.config";
import { recordAuditLog } from "@/lib/audit";
import { checkAtomicRateLimit, extractClientIp } from "@/lib/validation";

async function isLoginThrottled(email: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 15 * 60_000);
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, "AUTH_LOGIN_FAILED"),
          gte(auditLogs.createdAt, since),
          sql`${auditLogs.metadata}->>'email' = ${email}`
        )
      );
    return Number(row?.count ?? 0) >= 5;
  } catch (err) {
    console.error("[Auth] Login throttle check failed (fail-closed):", err);
    return true;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: DrizzleAdapter(db),
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";

        if (!email || !password) {
          return null;
        }

        const ip = request ? extractClientIp(request) : "unknown";
        const [emailAllowed, ipAllowed] = await Promise.all([
          checkAtomicRateLimit({
            key: `login:email:${email}`,
            maxAttempts: 8,
            windowSeconds: 15 * 60,
          }),
          checkAtomicRateLimit({
            key: `login:ip:${ip}`,
            maxAttempts: 20,
            windowSeconds: 15 * 60,
          }),
        ]);
        if (!emailAllowed || !ipAllowed || (await isLoginThrottled(email))) {
          await recordAuditLog({
            action: "AUTH_LOGIN_THROTTLED",
            resource: "auth:credentials",
            status: "denied",
            metadata: { email },
          });
          return null;
        }

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.email, email))
          .limit(1);

        if (!user || !user.passwordHash) {
          await recordAuditLog({
            action: "AUTH_LOGIN_FAILED",
            resource: "auth:credentials",
            status: "denied",
            metadata: { email, reason: "user_not_found" },
          });
          return null;
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          await recordAuditLog({
            userId: user.id,
            action: "AUTH_LOGIN_FAILED",
            resource: "auth:credentials",
            status: "denied",
            metadata: { email, reason: "invalid_password" },
          });
          return null;
        }

        await recordAuditLog({
          userId: user.id,
          action: "AUTH_LOGIN",
          resource: "auth:credentials",
          status: "success",
          metadata: { email },
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
});
