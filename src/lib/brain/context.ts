import {
  and,
  cosineDistance,
  desc,
  eq,
  ilike,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  actionApprovals,
  knowledgeDocs,
  projects,
  tasks,
} from "@/db/schema";
import { generateEmbedding } from "@/lib/memory/embeddings";
import { searchRelevantMemories } from "@/lib/memory/engine";
import { escapeIlikePattern } from "@/lib/validation";
import type { SamiraWorkspace } from "@/lib/ai/prompts";
import type { AgentDefinition } from "@/lib/agents/registry";

export type KnowledgeRetrievalMode = "vector" | "keyword" | "none";

export interface KnowledgeContextDoc {
  title: string;
  category: string;
  content: string;
  similarity?: number;
}

export interface MemoryContextItem {
  category: string;
  title: string;
  content: string;
}

export interface TaskContextItem {
  title: string;
  status: string;
  priority: string;
  dueAt: Date | null;
}

export interface ProjectContextItem {
  name: string;
  status: string;
  githubRepo: string | null;
}

export interface ApprovalContextItem {
  title: string;
  actionType: string;
  riskLevel: string;
  approvalStatus: string;
}

export interface WorkspaceContextResult {
  relevantMemories: MemoryContextItem[];
  workspaceDocs: KnowledgeContextDoc[];
  knowledgeMode: KnowledgeRetrievalMode;
  openTasks: TaskContextItem[];
  userProjects: ProjectContextItem[];
  pendingApprovals: ApprovalContextItem[];
}

export async function searchRelevantKnowledgeDocs(params: {
  userId: string;
  workspaceType: SamiraWorkspace;
  query: string;
  limit?: number;
}): Promise<{ docs: KnowledgeContextDoc[]; mode: KnowledgeRetrievalMode }> {
  const cleanQuery = params.query.trim();
  const maxItems = params.limit ?? 3;
  if (!cleanQuery) {
    return { docs: [], mode: "none" };
  }

  const baseConditions = [
    eq(knowledgeDocs.userId, params.userId),
    eq(knowledgeDocs.workspaceType, params.workspaceType),
  ];

  const queryEmbedding = await generateEmbedding(cleanQuery);
  if (queryEmbedding) {
    const similarity = sql<number>`1 - (${cosineDistance(
      knowledgeDocs.embedding,
      queryEmbedding
    )})`;

    const vectorRows = await db
      .select({
        title: knowledgeDocs.title,
        category: knowledgeDocs.category,
        content: knowledgeDocs.content,
        similarity,
      })
      .from(knowledgeDocs)
      .where(and(...baseConditions, isNotNull(knowledgeDocs.embedding)))
      .orderBy(desc(similarity))
      .limit(maxItems);

    const relevantRows = vectorRows.filter(
      (row) => Number(row.similarity ?? 0) >= 0.45
    );

    if (relevantRows.length > 0) {
      return {
        docs: relevantRows.map((row) => ({
          title: row.title,
          category: row.category,
          content: row.content,
          similarity: Number(row.similarity ?? 0),
        })),
        mode: "vector",
      };
    }
  }

  const keywords = cleanQuery
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .slice(0, 3);

  if (keywords.length === 0) {
    return { docs: [], mode: "none" };
  }

  const keywordRows = await db
    .select({
      title: knowledgeDocs.title,
      category: knowledgeDocs.category,
      content: knowledgeDocs.content,
    })
    .from(knowledgeDocs)
    .where(
      and(
        ...baseConditions,
        or(
          ...keywords.flatMap((kw) => {
            const safeKw = `%${escapeIlikePattern(kw)}%`;
            return [
              ilike(knowledgeDocs.title, safeKw),
              ilike(knowledgeDocs.content, safeKw),
            ];
          })
        )
      )
    )
    .orderBy(desc(knowledgeDocs.updatedAt))
    .limit(maxItems);

  if (keywordRows.length > 0) {
    return { docs: keywordRows, mode: "keyword" };
  }

  return { docs: [], mode: "none" };
}

export async function buildWorkspaceContext(params: {
  userId: string;
  workspaceType: SamiraWorkspace;
  query: string;
  contextNeeds: {
    memory: boolean;
    knowledge: boolean;
    tasks: boolean;
    projects: boolean;
  };
}): Promise<WorkspaceContextResult> {
  const [
    relevantMemories,
    knowledgeResult,
    recentTasks,
    userProjects,
    pendingApprovals,
  ] = await Promise.all([
    params.contextNeeds.memory
      ? searchRelevantMemories({
          userId: params.userId,
          workspaceType: params.workspaceType,
          query: params.query,
          limit: 3,
        })
      : Promise.resolve([]),
    params.contextNeeds.knowledge
      ? searchRelevantKnowledgeDocs({
          userId: params.userId,
          workspaceType: params.workspaceType,
          query: params.query,
          limit: 3,
        })
      : Promise.resolve({ docs: [], mode: "none" as const }),
    params.contextNeeds.tasks
      ? db
          .select({
            title: tasks.title,
            status: tasks.status,
            priority: tasks.priority,
            dueAt: tasks.dueAt,
          })
          .from(tasks)
          .where(
            and(
              eq(tasks.userId, params.userId),
              eq(tasks.workspaceType, params.workspaceType)
            )
          )
          .orderBy(desc(tasks.updatedAt))
          .limit(12)
      : Promise.resolve([]),
    params.contextNeeds.projects
      ? db
          .select({
            name: projects.name,
            status: projects.status,
            githubRepo: projects.githubRepo,
          })
          .from(projects)
          .where(
            and(
              eq(projects.userId, params.userId),
              eq(projects.workspaceType, params.workspaceType)
            )
          )
          .orderBy(desc(projects.updatedAt))
          .limit(5)
      : Promise.resolve([]),
    db
      .select({
        title: actionApprovals.title,
        actionType: actionApprovals.actionType,
        riskLevel: actionApprovals.riskLevel,
        approvalStatus: actionApprovals.approvalStatus,
      })
      .from(actionApprovals)
      .where(
        and(
          eq(actionApprovals.userId, params.userId),
          eq(actionApprovals.workspaceType, params.workspaceType),
          eq(actionApprovals.approvalStatus, "pending")
        )
      )
      .orderBy(desc(actionApprovals.createdAt))
      .limit(3),
  ]);

  const openTasks = recentTasks
    .filter((t) => t.status !== "completed" && t.status !== "done")
    .slice(0, 8);

  return {
    relevantMemories,
    workspaceDocs: knowledgeResult.docs,
    knowledgeMode: knowledgeResult.mode,
    openTasks,
    userProjects,
    pendingApprovals,
  };
}

export function formatContextSections(params: {
  agent: Pick<AgentDefinition, "name" | "systemGuidance">;
  context: WorkspaceContextResult;
}): string {
  const { agent, context } = params;

  const liveTaskContext =
    context.openTasks.length > 0
      ? "\n\nOpen Workspace Tasks:\n" +
        context.openTasks
          .map(
            (t) =>
              `- [${t.priority}] ${t.title} (${t.status}${t.dueAt ? ", due " + new Date(t.dueAt).toLocaleDateString("en-IN") : ""})`
          )
          .join("\n")
      : "";

  const liveProjectContext =
    context.userProjects.length > 0
      ? "\n\nAlphabet Infosystems & Active Projects:\n" +
        context.userProjects
          .map(
            (p) =>
              `- ${p.name} [${p.status}]${p.githubRepo ? " (" + p.githubRepo + ")" : ""}`
          )
          .join("\n")
      : "";

  const liveApprovalContext =
    context.pendingApprovals.length > 0
      ? "\n\nPending Action Guardian Approvals:\n" +
        context.pendingApprovals
          .map((a) => `- [${a.riskLevel}] ${a.title} (${a.actionType})`)
          .join("\n")
      : "";

  const founderIdentityContext =
    "\n\nCore Founder & Company Context: Shivam Patel is the Founder of Alphabet Infosystems (core services: Website Development, ERP Systems, SaaS Products, AI Automation, Business Software Solutions).";

  const memoryContext =
    context.relevantMemories.length > 0
      ? "\n\nRelevant Long-Term Memories:\n" +
        context.relevantMemories
          .map((m) => `- [${m.category}] ${m.title}: ${m.content.slice(0, 150)}`)
          .join("\n")
      : "";

  const knowledgeContext =
    context.workspaceDocs.length > 0
      ? "\n\nRelevant Knowledge Center Notes:\n" +
        context.workspaceDocs
          .map((d) => `- [${d.category}] ${d.title}: ${d.content.slice(0, 180)}`)
          .join("\n")
      : "";

  const agentContext = `\n\nActive Agent: ${agent.name}\nRole Guidance: ${agent.systemGuidance}`;

  return (
    founderIdentityContext +
    agentContext +
    memoryContext +
    knowledgeContext +
    liveTaskContext +
    liveProjectContext +
    liveApprovalContext
  );
}
