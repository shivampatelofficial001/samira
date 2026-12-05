import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { actionApprovals } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { AppShell } from "@/components/shell/AppShell";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  const userName = session.user.name ?? "Shivam Patel";
  const userEmail = session.user.email ?? "";
  const [pendingRow] = await db.select({ count: sql<number>`count(*)::int` }).from(actionApprovals).where(and(eq(actionApprovals.userId, userId), eq(actionApprovals.approvalStatus, "pending")));
  const pendingAlertsCount = Number(pendingRow?.count ?? 0);

  async function handleSignOut() {
    "use server";
    await recordAuditLog({
      userId,
      action: "AUTH_LOGOUT",
      resource: "auth:session",
      status: "success",
    });
    await signOut({ redirectTo: "/login" });
  }

  return (
    <AppShell
      userName={userName}
      userEmail={userEmail}
      pendingAlertsCount={pendingAlertsCount}
      signOutAction={handleSignOut}
    >
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFD] flex items-center justify-center text-sm text-neutral-500">
          Loading Samira OS...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
