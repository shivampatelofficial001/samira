import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import {
  ArrowRight,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  MessageSquare,
  Workflow,
} from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { generateDailyBriefing } from "@/lib/proactive/briefing";
import { AskSamiraCard } from "@/components/dashboard/AskSamiraCard";

function padTwo(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

function getIstGreeting(): string {
  const istHour = new Date(Date.now() + 5.5 * 60 * 60 * 1000).getUTCHours();
  if (istHour < 12) return "Good morning";
  if (istHour < 17) return "Good afternoon";
  return "Good evening";
}

async function OverviewContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  const firstName = (session.user.name ?? "Shivam").split(" ")[0];

  const [briefing, memCountRow] = await Promise.all([
    generateDailyBriefing(userId),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(memories)
      .where(eq(memories.userId, userId)),
  ]);

  const memoriesCount = Number(memCountRow[0]?.count ?? 0);
  const initials = (session.user.name ?? "SP")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex flex-col gap-4">
      {/* Greeting Hero */}
      <section className="flex items-center gap-4 py-1" aria-label="Greeting">
        <div className="shrink-0 w-16 h-16 rounded-full p-0.5 bg-white shadow-md border border-white flex items-center justify-center">
          <div className="w-full h-full rounded-full bg-gradient-to-br from-[#EFF0FF] via-[#DCE9FF] to-[#FFEFD4] flex items-center justify-center text-lg font-bold text-[#0051DF]">
            {initials || "SP"}
          </div>
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.25px] text-[#0B1C30]">
            {getIstGreeting()}, {firstName}!
          </h1>
          <p className="text-sm text-[#434655]">
            Your intelligent workspace is ready.
          </p>
        </div>
      </section>

      {/* 2x2 Pastel Stat Cards Grid */}
      <section
        aria-label="Workspace Summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch"
      >
        {/* My Tasks (Sky Blue Tint) */}
        <article className="h-full bg-[#EFF0FF]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_12px_32px_-8px_rgba(47,107,255,0.08)] flex flex-col justify-between gap-2">
          <header className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#0051DF] text-white shrink-0">
              <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
            </span>
            <h2 className="text-[15px] font-semibold text-[#0B1C30]">My Tasks</h2>
          </header>
          <div className="flex items-center gap-2">
            <span className="text-[28px] leading-[34px] font-bold text-[#0B1C30] tabular-nums">
              {padTwo(briefing.summary.openTasksCount)}
            </span>
            <span className="text-xs font-medium text-[#006B5F] tabular-nums">
              {briefing.summary.highPriorityCount > 0
                ? `${briefing.summary.highPriorityCount} high`
                : "clear"}
            </span>
          </div>
          <Link
            href="/dashboard/personal"
            className="text-xs font-medium text-[#0051DF] inline-flex items-center gap-1 hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>

        {/* Memory (Lavender Tint) */}
        <article className="h-full bg-[#F4EEFF]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_12px_32px_-8px_rgba(96,60,226,0.08)] flex flex-col justify-between gap-2">
          <header className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#603CE2] text-white shrink-0">
              <SparklesBadge />
            </span>
            <h2 className="text-[15px] font-semibold text-[#0B1C30]">Memory</h2>
          </header>
          <div className="flex items-center gap-2">
            <span className="text-[28px] leading-[34px] font-bold text-[#0B1C30] tabular-nums">
              {padTwo(memoriesCount)}
            </span>
            <span className="text-xs font-medium text-[#006B5F]">pgvector</span>
          </div>
          <Link
            href="/dashboard/memory"
            className="text-xs font-medium text-[#603CE2] inline-flex items-center gap-1 hover:underline"
          >
            <span>View Memory</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>

        {/* My Day (Mint Tint) */}
        <article className="h-full bg-[#E6FBF6]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_12px_32px_-8px_rgba(0,107,95,0.08)] flex flex-col justify-between gap-2">
          <header className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#006B5F] text-white shrink-0">
              <Calendar className="h-4 w-4 stroke-[1.75]" />
            </span>
            <h2 className="text-[15px] font-semibold text-[#0B1C30]">My Day</h2>
          </header>
          <div className="flex items-center gap-2">
            <span className="text-[22px] leading-[28px] font-semibold text-[#0B1C30]">
              Today
            </span>
          </div>
          <Link
            href="/dashboard/business"
            className="text-xs font-medium text-[#006B5F] inline-flex items-center gap-1 hover:underline"
          >
            <span>Business Hub</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>

        {/* Guardian Alerts (Soft Rose Tint) */}
        <article className="h-full bg-[#FFECEC]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_12px_32px_-8px_rgba(188,11,59,0.08)] flex flex-col justify-between gap-2">
          <header className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#BC0B3B] text-white shrink-0">
              <Bell className="h-4 w-4 stroke-[1.75]" />
            </span>
            <h2 className="text-[15px] font-semibold text-[#0B1C30]">
              Guardian
            </h2>
          </header>
          <div className="flex items-center gap-2">
            <span className="text-[28px] leading-[34px] font-bold text-[#0B1C30] tabular-nums">
              {padTwo(briefing.summary.pendingApprovalsCount)}
            </span>
          </div>
          <Link
            href="/dashboard/notifications"
            className="text-xs font-medium text-[#BC0B3B] inline-flex items-center gap-1 hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>
      </section>

      {/* Ask SAMIRA Frosted Glass Card */}
      <AskSamiraCard />

      {/* Quick Access Section */}
      <section aria-label="Quick Access" className="flex flex-col gap-2.5">
        <header className="flex items-center justify-between px-1">
          <h2 className="text-[18px] font-semibold text-[#0B1C30]">
            Quick Access
          </h2>
          <Link
            href="/dashboard/export"
            className="text-xs font-medium text-[#0051DF] inline-flex items-center gap-1 hover:underline"
          >
            <span>Export Center</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </header>

        <div className="grid grid-cols-2 gap-3.5 items-stretch">
          <Link
            href="/dashboard/chat"
            className="h-full bg-[#EFF0FF]/80 backdrop-blur-xl border border-white rounded-[22px] px-3.5 py-4 shadow-xs flex items-center gap-2.5 hover:border-[#2F6BFF] transition"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-[14px] bg-[#0051DF] text-white shrink-0">
              <MessageSquare className="h-4 w-4 stroke-[1.75]" />
            </span>
            <span className="text-[15px] font-semibold text-[#0B1C30]">
              AI Chat
            </span>
          </Link>

          <Link
            href="/dashboard/personal"
            className="h-full bg-[#E6FBF6]/80 backdrop-blur-xl border border-white rounded-[22px] px-3.5 py-4 shadow-xs flex items-center gap-2.5 hover:border-[#006B5F] transition"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-[14px] bg-[#006B5F] text-white shrink-0">
              <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
            </span>
            <span className="text-[15px] font-semibold text-[#0B1C30]">
              Tasks
            </span>
          </Link>

          <Link
            href="/dashboard/business"
            className="h-full bg-[#FFEFD4]/85 backdrop-blur-xl border border-white rounded-[22px] px-3.5 py-4 shadow-xs flex items-center gap-2.5 hover:border-[#C9A24B] transition"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-[14px] bg-[#795902] text-white shrink-0">
              <Briefcase className="h-4 w-4 stroke-[1.75]" />
            </span>
            <span className="text-[15px] font-semibold text-[#0B1C30]">
              Business
            </span>
          </Link>

          <Link
            href="/dashboard/workflows"
            className="h-full bg-[#F4EEFF]/80 backdrop-blur-xl border border-white rounded-[22px] px-3.5 py-4 shadow-xs flex items-center gap-2.5 hover:border-[#603CE2] transition"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-[14px] bg-[#603CE2] text-white shrink-0">
              <Workflow className="h-4 w-4 stroke-[1.75]" />
            </span>
            <span className="text-[15px] font-semibold text-[#0B1C30]">
              Automation
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}

function SparklesBadge() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[22px] bg-white/70 backdrop-blur-xl p-6 text-sm text-[#434655] border border-white">
          Loading SAMIRA workspace...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
