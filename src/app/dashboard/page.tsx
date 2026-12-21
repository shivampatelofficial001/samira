import { Suspense } from "react";
import Link from "next/link";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import {
  Activity,
  ArrowRight,
  Brain,
  Briefcase,
  CheckSquare,
  History,
  ShieldCheck,
  Sparkles,
  User,
  Workflow,
} from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  actionApprovals,
  auditLogs,
  memories,
  tasks,
} from "@/db/schema";
import { AskSamiraCard } from "@/components/dashboard/AskSamiraCard";
import { DailyBriefingCard } from "@/components/dashboard/DailyBriefingCard";
import { StatusBadge, SurfaceCard } from "@/components/ui/LuxuryPrimitives";
import { checkDailyTokenBudget } from "@/lib/ai/circuit-breaker";
import { generateDailyBriefing } from "@/lib/proactive/briefing";

function getTimeGreeting(): string {
  const istHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(new Date())
  );
  if (istHour < 12) return "Good morning";
  if (istHour < 17) return "Good afternoon";
  return "Good evening";
}

async function OverviewContent() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const userName = session.user.name ?? "Shivam";
  const greeting = getTimeGreeting();

  const [
    budget,
    briefing,
    [memoryCountRow],
    openTasksList,
    pendingApprovalsList,
    recentActivityList,
  ] = await Promise.all([
    checkDailyTokenBudget(userId),
    generateDailyBriefing(userId),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(memories)
      .where(eq(memories.userId, userId)),
    db
      .select({
        id: tasks.id,
        title: tasks.title,
        workspaceType: tasks.workspaceType,
        priority: tasks.priority,
        dueAt: tasks.dueAt,
      })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), ne(tasks.status, "completed")))
      .orderBy(desc(tasks.updatedAt))
      .limit(5),
    db
      .select({
        id: actionApprovals.id,
        title: actionApprovals.title,
        actionType: actionApprovals.actionType,
        riskLevel: actionApprovals.riskLevel,
        workspaceType: actionApprovals.workspaceType,
      })
      .from(actionApprovals)
      .where(
        and(
          eq(actionApprovals.userId, userId),
          eq(actionApprovals.approvalStatus, "pending")
        )
      )
      .orderBy(desc(actionApprovals.createdAt))
      .limit(4),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        status: auditLogs.status,
        workspaceType: auditLogs.workspaceType,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(eq(auditLogs.userId, userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(5),
  ]);

  const memoryCount = Number(memoryCountRow?.count ?? 0);
  const quotaPercent = Math.min(
    100,
    Math.round((budget.usedToday / Math.max(1, budget.limit)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Personalized Greeting & SAMIRA Status */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-[#D6D3CD]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]">
            {greeting}, {userName}
          </h1>
          <p className="text-sm text-[#4A4945] mt-1">
            Personal &amp; Alphabet Infosystems command center
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/personal"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CD] bg-white hover:border-[#A04E32]/40 px-3 py-2 text-xs font-medium text-[#18181B] transition"
          >
            <User className="h-3.5 w-3.5 text-[#A04E32]" />
            <span>Personal</span>
          </Link>
          <Link
            href="/dashboard/business"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] hover:bg-[#132C4A] px-3 py-2 text-xs font-medium text-white transition"
          >
            <Briefcase className="h-3.5 w-3.5 text-[#A04E32]" />
            <span>Business</span>
          </Link>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <SurfaceCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B6963]">Open Tasks</span>
            <CheckSquare className="h-4 w-4 text-[#A04E32]" />
          </div>
          <p className="text-2xl font-semibold text-[#18181B] mt-2 font-sans tabular-nums">
            {String(briefing.summary.openTasksCount).padStart(2, "0")}
          </p>
          <Link
            href="/dashboard/personal"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A04E32] mt-2 hover:underline"
          >
            <span>Manage tasks</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </SurfaceCard>

        <SurfaceCard tint="lavender" className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#884028]">Memory Center</span>
            <Brain className="h-4 w-4 text-[#884028]" />
          </div>
          <p className="text-2xl font-semibold text-[#18181B] mt-2 font-sans tabular-nums">
            {String(memoryCount).padStart(2, "0")}
          </p>
          <Link
            href="/dashboard/memory"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#884028] mt-2 hover:underline"
          >
            <span>Review &amp; pin</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </SurfaceCard>

        <SurfaceCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B6963]">Action Guardian</span>
            <ShieldCheck className="h-4 w-4 text-[#A04E32]" />
          </div>
          <p className="text-2xl font-semibold text-[#18181B] mt-2 font-sans tabular-nums">
            {String(briefing.summary.pendingApprovalsCount).padStart(2, "0")}
          </p>
          <Link
            href="/dashboard/notifications"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A04E32] mt-2 hover:underline"
          >
            <span>{briefing.summary.pendingApprovalsCount > 0 ? "Review queue" : "All clear"}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </SurfaceCard>

        <SurfaceCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B6963]">Daily AI Quota</span>
            <Activity className="h-4 w-4 text-[#A04E32]" />
          </div>
          <p className="text-2xl font-semibold text-[#18181B] mt-2 font-sans tabular-nums">
            {quotaPercent}%
          </p>
          <p className="text-[11px] text-[#6B6963] mt-2 font-sans tabular-nums truncate">
            {budget.usedToday.toLocaleString()} / {budget.limit.toLocaleString()}
          </p>
        </SurfaceCard>
      </div>

      {/* Prominent AI Interaction Area */}
      <AskSamiraCard />

      <DailyBriefingCard
        focusDigest={briefing.focusDigest}
        recommendations={briefing.recommendations}
      />

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4">
        <SurfaceCard className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#18181B]">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/dashboard/workflows"
              className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] hover:border-[#A04E32]/40 p-2.5 text-xs font-medium text-[#18181B] flex items-center gap-2 transition"
            >
              <Workflow className="h-3.5 w-3.5 text-[#A04E32]" />
              <span>Workflows</span>
            </Link>
            <Link
              href="/dashboard/knowledge"
              className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] hover:border-[#A04E32]/40 p-2.5 text-xs font-medium text-[#18181B] flex items-center gap-2 transition"
            >
              <Brain className="h-3.5 w-3.5 text-[#884028]" />
              <span>Knowledge</span>
            </Link>
            <Link
              href="/dashboard/diagnostics"
              className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] hover:border-[#A04E32]/40 p-2.5 text-xs font-medium text-[#18181B] flex items-center gap-2 transition"
            >
              <Activity className="h-3.5 w-3.5 text-[#047857]" />
              <span>Diagnostics</span>
            </Link>
            <Link
              href="/dashboard/export"
              className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] hover:border-[#A04E32]/40 p-2.5 text-xs font-medium text-[#18181B] flex items-center gap-2 transition"
            >
              <History className="h-3.5 w-3.5 text-[#A04E32]" />
              <span>Export Data</span>
            </Link>
          </div>
        </SurfaceCard>
      </div>

      {/* Pending Approvals, Open Tasks, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181B]">
              Pending Approvals
            </h2>
            <Link
              href="/dashboard/notifications"
              className="text-[11px] font-medium text-[#A04E32] hover:underline"
            >
              Open queue
            </Link>
          </div>
          {pendingApprovalsList.length === 0 ? (
            <p className="text-xs text-[#6B6963]">
              No pending Action Guardian items.
            </p>
          ) : (
            <div className="space-y-2">
              {pendingApprovalsList.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#18181B] truncate">
                      {a.title}
                    </p>
                    <p className="text-[11px] text-[#6B6963]">
                      {a.workspaceType} · {a.actionType}
                    </p>
                  </div>
                  <StatusBadge
                    variant={
                      a.riskLevel === "high" || a.riskLevel === "critical"
                        ? "danger"
                        : "gold"
                    }
                  >
                    {a.riskLevel}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181B]">
              Open Tasks
            </h2>
            <Link
              href="/dashboard/personal"
              className="text-[11px] font-medium text-[#A04E32] hover:underline"
            >
              View all
            </Link>
          </div>
          {openTasksList.length === 0 ? (
            <p className="text-xs text-[#6B6963]">
              All tasks are completed.
            </p>
          ) : (
            <div className="space-y-2">
              {openTasksList.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#18181B] truncate">
                      {t.title}
                    </p>
                    <p className="text-[11px] text-[#6B6963]">
                      {t.workspaceType}
                      {t.dueAt
                        ? ` · Due ${new Date(t.dueAt).toLocaleDateString("en-IN")}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge
                    variant={t.priority === "high" ? "warning" : "neutral"}
                  >
                    {t.priority}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181B]">
              Recent Activity
            </h2>
            <Link
              href="/dashboard/activity"
              className="text-[11px] font-medium text-[#A04E32] hover:underline"
            >
              Activity log
            </Link>
          </div>
          {recentActivityList.length === 0 ? (
            <p className="text-xs text-[#6B6963]">No recent activity logged.</p>
          ) : (
            <div className="space-y-2">
              {recentActivityList.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-sans tabular-nums font-medium text-[#18181B] truncate">
                      {log.action}
                    </p>
                    <p className="text-[10px] text-[#6B6963]">
                      {new Date(log.createdAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <StatusBadge
                    variant={log.status === "success" ? "success" : "danger"}
                  >
                    {log.status}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 rounded-xl bg-white border border-[#D6D3CD] animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-24 rounded-xl bg-white border border-[#D6D3CD] animate-pulse" />
            <div className="h-24 rounded-xl bg-white border border-[#D6D3CD] animate-pulse" />
            <div className="h-24 rounded-xl bg-white border border-[#D6D3CD] animate-pulse" />
            <div className="h-24 rounded-xl bg-white border border-[#D6D3CD] animate-pulse" />
          </div>
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
