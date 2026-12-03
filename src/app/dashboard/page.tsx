import { Suspense } from "react";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { auth, signOut } from "@/auth";
import { db } from "@/db";
import { auditLogs, workspaces } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";

async function DashboardContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;

  const userWorkspaces = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.userId, userId));

  const recentLogs = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.userId, userId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(5);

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
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="flex items-center justify-between bg-white border border-neutral-200/80 rounded-2xl p-5 shadow-sm">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            Samira OS • Protected Session
          </p>
          <h1 className="text-lg font-semibold mt-0.5">
            Welcome, {session.user.name ?? session.user.email}
          </h1>
          <p className="text-xs text-neutral-500">
            Role: {session.user.role} • {session.user.email}
          </p>
        </div>
        <form action={handleSignOut}>
          <button
            type="submit"
            className="rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
          >
            Sign out
          </button>
        </form>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        {userWorkspaces.map((ws) => (
          <div
            key={ws.id}
            className="bg-white border border-neutral-200/80 rounded-2xl p-5 shadow-sm"
          >
            <span className="inline-block text-[11px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
              {ws.type}
            </span>
            <h2 className="text-base font-semibold mt-2">{ws.name}</h2>
            <p className="text-sm text-neutral-500 mt-1">{ws.description}</p>
          </div>
        ))}
      </section>

      <section className="bg-white border border-neutral-200/80 rounded-2xl p-5 shadow-sm">
        <h2 className="text-sm font-semibold mb-3">Recent Security Audit Trail</h2>
        <div className="space-y-2">
          {recentLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between text-xs border-b border-neutral-100 pb-2 last:border-0 last:pb-0"
            >
              <span className="font-mono font-medium text-neutral-800">
                {log.action}
              </span>
              <span className="text-neutral-500">{log.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-[#FBFBFD] text-neutral-900 px-4 py-8">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto rounded-2xl border border-neutral-200/80 bg-white p-6 text-sm text-neutral-500 shadow-sm">
            Loading Samira workspace...
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </main>
  );
}
