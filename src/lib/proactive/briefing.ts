import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { actionApprovals, projects, tasks } from "@/db/schema";
import { checkDailyTokenBudget } from "@/lib/ai/circuit-breaker";
import {
  buildProactiveRecommendations,
  type ProactiveRecommendation,
} from "./signals";

export type { ProactiveRecommendation };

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
            ne(tasks.status, "done"),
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
            ...(workspaceType
              ? [eq(actionApprovals.workspaceType, workspaceType)]
              : [])
          )
        )
        .orderBy(desc(actionApprovals.createdAt))
        .limit(10),
      workspaceType === "personal"
        ? Promise.resolve([])
        : db
            .select()
            .from(projects)
            .where(
              and(
                eq(projects.userId, userId),
                ne(projects.status, "completed")
              )
            )
            .orderBy(desc(projects.updatedAt))
            .limit(10),
      checkDailyTokenBudget(userId),
    ]);

  const now = new Date();
  const analysis = buildProactiveRecommendations({
    openTasks,
    pendingApprovals,
    activeProjects,
    tokenBudget,
    now,
    maxRecommendations: 5,
  });

  return {
    generatedAt: now.toISOString(),
    summary: {
      openTasksCount: analysis.activeTasks.length,
      highPriorityCount: analysis.highPriorityCount,
      overdueCount: analysis.overdueCount,
      dueSoonCount: analysis.dueSoonCount,
      staleProjectsCount: analysis.staleProjectsCount,
      pendingApprovalsCount: pendingApprovals.length,
      activeProjectsCount: activeProjects.length,
      usedTokensToday: tokenBudget.usedToday,
      tokenLimit: tokenBudget.limit,
    },
    focusDigest: analysis.activeTasks.slice(0, 3),
    recommendations: analysis.recommendations,
  };
}
