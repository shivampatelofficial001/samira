import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { actionApprovals, projects, tasks } from "@/db/schema";
import { checkDailyTokenBudget } from "@/lib/ai/circuit-breaker";

export interface ProactiveRecommendation {
  id: string;
  severity: "info" | "attention" | "urgent";
  title: string;
  why: string;
  href: string;
  actionLabel: string;
}

export async function generateDailyBriefing(
  userId: string,
  workspaceType?: "personal" | "business"
) {
  const [openTasks, pendingApprovals, activeProjects, tokenBudget] =
    await Promise.all([
      db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            ne(tasks.status, "completed"),
            ...(workspaceType ? [eq(tasks.workspaceType, workspaceType)] : [])
          )
        )
        .orderBy(desc(tasks.createdAt))
        .limit(20),
      db
        .select()
        .from(actionApprovals)
        .where(
          and(
            eq(actionApprovals.userId, userId),
            eq(actionApprovals.approvalStatus, "pending"),
            ...(workspaceType ? [eq(actionApprovals.workspaceType, workspaceType)] : [])
          )
        )
        .orderBy(desc(actionApprovals.createdAt))
        .limit(10),
      workspaceType === "personal"
        ? Promise.resolve([])
        : db
            .select()
            .from(projects)
            .where(and(eq(projects.userId, userId), ne(projects.status, "completed")))
            .orderBy(desc(projects.updatedAt))
            .limit(10),
      checkDailyTokenBudget(userId),
    ]);

  const now = new Date();
  const overdueTasks = openTasks.filter(
    (t) => t.dueAt && new Date(t.dueAt) < now
  );
  const highPriorityTasks = openTasks.filter((t) => t.priority === "high");

  const recommendations: ProactiveRecommendation[] = [];

  if (pendingApprovals.length > 0) {
    recommendations.push({
      id: "pending-approvals",
      severity: "urgent",
      title: `${pendingApprovals.length} action(s) waiting in Action Guardian`,
      why: `Guarded actions (${pendingApprovals[0].actionType}) require your explicit approval before execution.`,
      href: "/dashboard/notifications",
      actionLabel: "Review Approvals",
    });
  }

  if (overdueTasks.length > 0) {
    recommendations.push({
      id: "overdue-tasks",
      severity: "urgent",
      title: `${overdueTasks.length} overdue task(s) need attention`,
      why: `Task "${overdueTasks[0].title}" has passed its scheduled due date.`,
      href:
        overdueTasks[0].workspaceType === "business"
          ? "/dashboard/business"
          : "/dashboard/personal",
      actionLabel: "Open Tasks",
    });
  } else if (highPriorityTasks.length > 0) {
    recommendations.push({
      id: "high-priority-tasks",
      severity: "attention",
      title: `${highPriorityTasks.length} high-priority task(s) open today`,
      why: `Focusing first on "${highPriorityTasks[0].title}" prevents workflow bottlenecks.`,
      href:
        highPriorityTasks[0].workspaceType === "business"
          ? "/dashboard/business"
          : "/dashboard/personal",
      actionLabel: "View Priority Tasks",
    });
  }

  if (tokenBudget.warning80) {
    recommendations.push({
      id: "token-budget-80",
      severity: "attention",
      title: "AI free-tier token quota above 80%",
      why: `Used ${tokenBudget.usedToday.toLocaleString()} of ${tokenBudget.limit.toLocaleString()} daily tokens; keep prompts concise to preserve ₹0 budget.`,
      href: "/dashboard/chat",
      actionLabel: "Check Chat Status",
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: "all-clear",
      severity: "info",
      title: "All workspaces are clear and on track",
      why: "No overdue tasks, no pending Action Guardian approvals, and AI token budget is healthy.",
      href: "/dashboard/chat",
      actionLabel: "Plan with Samira",
    });
  }

  return {
    generatedAt: now.toISOString(),
    summary: {
      openTasksCount: openTasks.length,
      highPriorityCount: highPriorityTasks.length,
      pendingApprovalsCount: pendingApprovals.length,
      activeProjectsCount: activeProjects.length,
      usedTokensToday: tokenBudget.usedToday,
      tokenLimit: tokenBudget.limit,
    },
    focusDigest: openTasks.slice(0, 3),
    recommendations: recommendations.slice(0, 3),
  };
}
