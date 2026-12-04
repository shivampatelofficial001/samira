import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Cpu,
  Globe,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/db";
import { auditLogs, workspaces } from "@/db/schema";
import { generateDailyBriefing } from "@/lib/proactive/briefing";

async function OverviewContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;

  const [userWorkspaces, recentLogs, briefing] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.userId, userId)),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.userId, userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(5),
    generateDailyBriefing(userId),
  ]);

  return (
    <div className="space-y-6">
      {/* Executive Header Card */}
      <section className="bg-white rounded-2xl p-6 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-4px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Samira OS • Protected Session
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-neutral-950 mt-2.5">
              Welcome back, {session.user.name ?? "Shivam"}
            </h1>
            <p className="text-sm text-neutral-500 mt-1">
              {briefing.summary.openTasksCount} open task(s) •{" "}
              {briefing.summary.activeProjectsCount} active project(s) •{" "}
              {briefing.summary.pendingApprovalsCount} pending approval(s)
            </p>
          </div>
          <Link
            href="/dashboard/chat"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 text-white px-4 py-2.5 text-xs font-medium shadow-sm hover:bg-neutral-800 transition shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Open Samira Chat</span>
          </Link>
        </div>
      </section>

      {/* Daily Intelligence Briefing & Explainable Recommendations */}
      <section className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-neutral-800" />
            <h2 className="text-sm font-semibold tracking-tight">
              Daily Intelligence Briefing
            </h2>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">
            Focus Digest
          </span>
        </div>

        <div className="space-y-2.5">
          {briefing.recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-neutral-200/80 bg-[#FAFBFD] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      rec.severity === "urgent"
                        ? "bg-rose-500"
                        : rec.severity === "attention"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                  />
                  <p className="text-xs font-semibold text-neutral-950">
                    {rec.title}
                  </p>
                </div>
                <p className="text-[11px] text-neutral-500 pl-4">{rec.why}</p>
              </div>

              <Link
                href={rec.href}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-medium text-neutral-800 hover:bg-neutral-50 self-start sm:self-center shrink-0"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Workspaces */}
      <section className="grid gap-4 sm:grid-cols-2">
        {userWorkspaces.map((ws) => {
          const isBusiness = ws.type === "business";
          const href = isBusiness ? "/dashboard/business" : "/dashboard/personal";

          return (
            <Link
              key={ws.id}
              href={href}
              className="group bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03),0_6px_16px_-4px_rgba(0,0,0,0.04)] hover:ring-neutral-300 hover:-translate-y-[1px] transition-all duration-200 block"
            >
              <div className="flex items-start justify-between">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center border ${
                    isBusiness
                      ? "bg-indigo-50/70 border-indigo-200/60 text-indigo-700"
                      : "bg-emerald-50/70 border-emerald-200/60 text-emerald-700"
                  }`}
                >
                  {isBusiness ? (
                    <Briefcase className="h-4.5 w-4.5" />
                  ) : (
                    <User className="h-4.5 w-4.5" />
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-400 group-hover:text-neutral-900 transition">
                  <span>Open</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  {ws.type} Workspace
                </p>
                <h2 className="text-base font-semibold tracking-tight text-neutral-950 mt-0.5">
                  {ws.name}
                </h2>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  {ws.description}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* System Metrics */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/dashboard/notifications"
          className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:ring-neutral-300 transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-neutral-500">
              Action Guardian
            </p>
            <ShieldCheck className="h-4 w-4 text-neutral-700" />
          </div>
          <p className="text-2xl font-semibold tracking-tight tabular-nums mt-2">
            {briefing.summary.pendingApprovalsCount}{" "}
            <span className="text-xs font-normal text-neutral-400">pending</span>
          </p>
          <p className="text-[11px] text-neutral-500 mt-1">
            Tap to review guarded actions
          </p>
        </Link>

        <Link
          href="/dashboard/agents"
          className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:ring-neutral-300 transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-neutral-500">Agent Mesh</p>
            <Cpu className="h-4 w-4 text-neutral-700" />
          </div>
          <p className="text-2xl font-semibold tracking-tight tabular-nums mt-2">
            8 <span className="text-xs font-normal text-emerald-600">active</span>
          </p>
          <p className="text-[11px] text-neutral-500 mt-1">
            Tap to inspect agent permissions &amp; logs
          </p>
        </Link>

        <div className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-neutral-500">
              Language Core
            </p>
            <Globe className="h-4 w-4 text-neutral-400" />
          </div>
          <p className="text-lg font-semibold tracking-tight mt-2">
            ગુજરાતી • हिन्दी • EN
          </p>
          <p className="text-[11px] text-neutral-400 mt-1.5">
            Voice &amp; AI streaming active
          </p>
        </div>
      </section>

      {/* Audit Timeline */}
      <section className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold tracking-tight">
              Security Audit Trail
            </h2>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">
            Neon PostgreSQL
          </span>
        </div>

        <div className="divide-y divide-neutral-100">
          {recentLogs.map((log) => (
            <div
              key={log.id}
              className="py-2.5 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="font-mono font-medium text-neutral-800 truncate">
                  {log.action}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-[11px] text-neutral-400 hidden sm:inline">
                  {new Date(log.createdAt).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  {log.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-white p-6 text-sm text-neutral-500 ring-1 ring-black/[0.05]">
          Loading command center...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
