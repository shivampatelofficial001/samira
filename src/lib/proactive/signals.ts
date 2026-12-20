export interface ProactiveRecommendation {
  id: string;
  severity: "info" | "attention" | "urgent";
  title: string;
  why: string;
  href: string;
  actionLabel: string;
}

export interface ProactiveTaskInput {
  title: string;
  status: string;
  priority: string;
  workspaceType: string;
  dueAt: Date | string | null;
}

export interface ProactiveApprovalInput {
  actionType: string;
}

export interface ProactiveProjectInput {
  name: string;
  status: string;
  updatedAt: Date | string | null;
}

export interface ProactiveTokenBudgetInput {
  usedToday: number;
  limit: number;
  warning80: boolean;
}

const SEVERITY_RANK: Record<ProactiveRecommendation["severity"], number> = {
  urgent: 0,
  attention: 1,
  info: 2,
};

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function buildProactiveRecommendations<
  TTask extends ProactiveTaskInput,
>(params: {
  openTasks: TTask[];
  pendingApprovals: ProactiveApprovalInput[];
  activeProjects: ProactiveProjectInput[];
  tokenBudget: ProactiveTokenBudgetInput;
  now?: Date;
  maxRecommendations?: number;
}): {
  activeTasks: TTask[];
  overdueCount: number;
  dueSoonCount: number;
  staleProjectsCount: number;
  highPriorityCount: number;
  recommendations: ProactiveRecommendation[];
} {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  const soonCutoffMs = nowMs + 48 * HOUR_MS;
  const staleCutoffMs = nowMs - 7 * DAY_MS;
  const maxItems = params.maxRecommendations ?? 5;

  const activeTasks = params.openTasks.filter(
    (t) => t.status !== "completed" && t.status !== "done"
  );

  const overdueTasks = activeTasks.filter((t) => {
    if (!t.dueAt) return false;
    return new Date(t.dueAt).getTime() < nowMs;
  });

  const dueSoonTasks = activeTasks.filter((t) => {
    if (!t.dueAt) return false;
    const dueMs = new Date(t.dueAt).getTime();
    return dueMs >= nowMs && dueMs <= soonCutoffMs;
  });

  const highPriorityTasks = activeTasks.filter((t) => t.priority === "high");

  const staleProjects = params.activeProjects.filter((p) => {
    if (!p.updatedAt) return false;
    return new Date(p.updatedAt).getTime() < staleCutoffMs;
  });

  const recommendations: ProactiveRecommendation[] = [];

  if (params.pendingApprovals.length > 0) {
    recommendations.push({
      id: "pending-approvals",
      severity: "urgent",
      title: `${params.pendingApprovals.length} action(s) waiting in Action Guardian`,
      why: `Guarded actions (${params.pendingApprovals[0].actionType}) require your explicit approval before execution.`,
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
  }

  if (dueSoonTasks.length > 0) {
    recommendations.push({
      id: "due-soon-tasks",
      severity: "attention",
      title: `${dueSoonTasks.length} task(s) due within 48 hours`,
      why: `Upcoming deadline for "${dueSoonTasks[0].title}" — plan time early to avoid last-minute delays.`,
      href:
        dueSoonTasks[0].workspaceType === "business"
          ? "/dashboard/business"
          : "/dashboard/personal",
      actionLabel: "Plan Upcoming",
    });
  }

  if (staleProjects.length > 0) {
    recommendations.push({
      id: "stale-projects",
      severity: "attention",
      title: `${staleProjects.length} active project(s) inactive for 7+ days`,
      why: `"${staleProjects[0].name}" has no recent updates — review progress or next milestone.`,
      href: "/dashboard/business",
      actionLabel: "Check Projects",
    });
  }

  if (overdueTasks.length === 0 && highPriorityTasks.length > 0) {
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

  if (params.tokenBudget.warning80) {
    recommendations.push({
      id: "token-budget-80",
      severity: "attention",
      title: "AI free-tier token quota above 80%",
      why: `Used ${params.tokenBudget.usedToday.toLocaleString()} of ${params.tokenBudget.limit.toLocaleString()} daily tokens; keep prompts concise to preserve zero-cost usage.`,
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

  recommendations.sort(
    (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
  );

  return {
    activeTasks,
    overdueCount: overdueTasks.length,
    dueSoonCount: dueSoonTasks.length,
    staleProjectsCount: staleProjects.length,
    highPriorityCount: highPriorityTasks.length,
    recommendations: recommendations.slice(0, maxItems),
  };
}
