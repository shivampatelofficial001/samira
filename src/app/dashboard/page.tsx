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
import { listAllAgents } from "@/lib/agents/registry";

async function OverviewContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  const totalAgents = listAllAgents().length;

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

  const tokenPercent = Math.min(
    100,
    Math.round(
      (briefing.summary.usedTokensToday /
        Math.max(1, briefing.summary.tokenLimit)) *
        100
    )
  );

  return (
    <div className="space-y-6">
      {/* Executive Hero Card */}
      <section className="bg-white rounded-2xl p-6 border border-[#CCE9FF] shadow-[0_4px_20px_-4px_rgba(21,121,230,0.08)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EEF6FF] border border-[#CCE9FF] px-3 py-1 text-[11px] font-medium text-[#0D3E7C]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Samira OS • Protected Session
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44] mt-2.5">
              Welcome back, {session.user.name ?? "Shivam"}
            </h1>
            <p className="text-sm text-[#0D3E7C]/75 mt-1">
              {briefing.summary.openTasksCount} open task(s) •{" "}
              {briefing.summary.activeProjectsCount} active project(s) •{" "}
              {briefing.summary.pendingApprovalsCount} pending approval(s)
            </p>
          </div>
          <Link
            href="/dashboard/chat"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1579E6] text-white px-4 py-2.5 text-xs font-semibold shadow-[0_3px_10px_rgba(21,121,230,0.28)] hover:bg-[#0D3E7C] transition shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Open Samira Chat</span>
          </Link>
        </div>

        {/* Token Budget Bar */}
        <div className="mt-5 pt-4 border-t border-[#CCE9FF]/50">
          <div className="flex items-center justify-between text-[11px] text-[#0D3E7C]/75 mb-1.5">
            <span className="font-medium">Daily AI Token Budget (IST)</span>
            <span className="font-mono tabular-nums">
              {briefing.summary.usedTokensToday.toLocaleString()} /{" "}
              {briefing.summary.tokenLimit.toLocaleString()} ({tokenPercent}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#EEF6FF] overflow-hidden">
            <div
              style={{ width: `${tokenPercent}%` }}
              className={`h-full rounded-full transition-all ${
                tokenPercent >= 80 ? "bg-[#DC2626]" : "bg-[#1579E6]"
              }`}
            />
          </div>
        </div>
      </section>

      {/* Daily Intelligence Briefing (Lavender Accent) */}
      <section className="bg-[#F4F0FF] rounded-2xl p-5 border border-[#E4D9FF] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#9671F6]" />
            <h2 className="text-sm font-semibold text-[#0A1F44]">
              Daily Intelligence Briefing
            </h2>
          </div>
          <span className="rounded-full bg-white/80 border border-[#E4D9FF] px-2.5 py-0.5 text-[10px] font-mono font-medium text-[#6D48D9]">
            Focus Digest
          </span>
        </div>

        <div className="space-y-2.5">
          {briefing.recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-white/80 bg-white/95 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-[0_1px_2px_rgba(10,31,68,0.04)]"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      rec.severity === "urgent"
                        ? "bg-[#DC2626]"
                        : rec.severity === "attention"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                  />
                  <p className="text-xs font-semibold text-[#0A1F44]">
                    {rec.title}
                  </p>
                </div>
                <p className="text-[11px] text-[#0D3E7C]/75 pl-4">{rec.why}</p>
              </div>

              <Link
                href={rec.href}
                className="inline-flex items-center gap-1 rounded-lg border border-[#CCE9FF] bg-[#EEF6FF] px-3 py-1.5 text-[11px] font-semibold text-[#1579E6] hover:bg-[#CCE9FF]/50 self-start sm:self-center shrink-0"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Tinted Workspace Cards (Mint + Soft Blue) */}
      <section className="grid gap-4 sm:grid-cols-2">
        {userWorkspaces.map((ws) => {
          const isBusiness = ws.type === "business";
          const href = isBusiness ? "/dashboard/business" : "/dashboard/personal";

          return (
            <Link
              key={ws.id}
              href={href}
              className={`group rounded-2xl p-5 border transition-all duration-200 hover:-translate-y-[1px] block ${
                isBusiness
                  ? "bg-[#EEF6FF] border-[#99D3FF]/70 hover:border-[#1579E6]"
                  : "bg-[#ECFDF5] border-[#A7F3D0] hover:border-emerald-500"
              }`}
            >
              <div className="flex items-start justify-between">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center bg-white border ${
                    isBusiness
                      ? "border-[#CCE9FF] text-[#1579E6]"
                      : "border-emerald-200 text-emerald-700"
                  }`}
                >
                  {isBusiness ? (
                    <Briefcase className="h-4.5 w-4.5" />
                  ) : (
                    <User className="h-4.5 w-4.5" />
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0D3E7C]/60 group-hover:text-[#0A1F44] transition">
                  <span>Open</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0D3E7C]/60">
                  {ws.type} Workspace
                </p>
                <h2 className="text-base font-bold tracking-tight text-[#0A1F44] mt-0.5">
                  {ws.name}
                </h2>
                <p className="text-xs text-[#0D3E7C]/75 mt-1 leading-relaxed">
                  {ws.description}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Bento Metrics (Peach, Lavender, Soft Blue) */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/dashboard/notifications"
          className="bg-[#FFF7ED] rounded-2xl p-5 border border-[#FED7AA] hover:border-amber-500 transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#9A3412]">
              Action Guardian
            </p>
            <ShieldCheck className="h-4 w-4 text-[#EA580C]" />
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-[#0A1F44] mt-2">
            {briefing.summary.pendingApprovalsCount}{" "}
            <span className="text-xs font-normal text-[#9A3412]/70">pending</span>
          </p>
          <p className="text-[11px] text-[#9A3412]/75 mt-1">
            Tap to review guarded actions
          </p>
        </Link>

        <Link
          href="/dashboard/agents"
          className="bg-[#F4F0FF] rounded-2xl p-5 border border-[#E4D9FF] hover:border-[#9671F6] transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#5B21B6]">Agent Mesh</p>
            <Cpu className="h-4 w-4 text-[#9671F6]" />
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-[#0A1F44] mt-2">
            {totalAgents}{" "}
            <span className="text-xs font-normal text-[#6D48D9]">registered</span>
          </p>
          <p className="text-[11px] text-[#5B21B6]/75 mt-1">
            Inspect permissions &amp; traces
          </p>
        </Link>

        <Link
          href="/dashboard/settings"
          className="bg-white rounded-2xl p-5 border border-[#CCE9FF] hover:border-[#1579E6] transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#0D3E7C]">
              Language Core
            </p>
            <Globe className="h-4 w-4 text-[#1579E6]" />
          </div>
          <p className="text-lg font-bold tracking-tight text-[#0A1F44] mt-2">
            ગુજરાતી • हिन्दी • EN
          </p>
          <p className="text-[11px] text-[#0D3E7C]/70 mt-1.5">
            Voice &amp; AI streaming active
          </p>
        </Link>
      </section>

      {/* Audit Timeline */}
      <section className="bg-white rounded-2xl p-5 border border-[#CCE9FF]/80 shadow-[0_1px_3px_rgba(10,31,68,0.04)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#1579E6]" />
            <h2 className="text-sm font-semibold text-[#0A1F44]">
              Security Audit Trail
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[#0D3E7C]/60">
            Neon PostgreSQL
          </span>
        </div>

        <div className="divide-y divide-[#EEF6FF]">
          {recentLogs.map((log) => {
            const isDenied = log.status === "denied" || log.status === "error";
            return (
              <div
                key={log.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isDenied ? "bg-[#DC2626]" : "bg-emerald-500"
                    }`}
                  />
                  <span className="font-mono font-medium text-[#0A1F44] truncate">
                    {log.action}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-[11px] text-[#0D3E7C]/55 hidden sm:inline">
                    {new Date(log.createdAt).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isDenied
                        ? "bg-red-50 border border-red-200 text-[#DC2626]"
                        : "bg-emerald-50 border border-emerald-200 text-emerald-700"
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-white p-6 text-sm text-[#0D3E7C] border border-[#CCE9FF]">
          Loading command center...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
