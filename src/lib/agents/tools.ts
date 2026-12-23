import { tool } from "ai";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { memories, tasks } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { escapeIlikePattern } from "@/lib/validation";
import { runLiveWebSearch } from "@/lib/research/web-search";
import { scanPublicWebsite } from "@/lib/research/website-scan";
import { fetchPageSpeedInsights } from "@/lib/research/pagespeed";
import { crawlSitePages } from "@/lib/research/site-crawl";

export function createSamiraAgentTools(params: {
  userId: string;
  workspaceType: "personal" | "business";
}) {
  const { userId, workspaceType } = params;

  return {
    create_task: tool({
      description:
        "Create a new task in the user's current workspace database. Use only when the user explicitly asks to add/create/save a task or reminder.",
      inputSchema: z.object({
        title: z.string().min(2).max(160),
        description: z.string().max(1000).optional(),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
      }),
      execute: async ({ title, description, priority }) => {
        const [created] = await db
          .insert(tasks)
          .values({
            userId,
            workspaceType,
            title: title.trim(),
            description: description?.trim() || null,
            priority,
            status: "pending",
          })
          .returning({
            id: tasks.id,
            title: tasks.title,
            priority: tasks.priority,
            status: tasks.status,
            workspaceType: tasks.workspaceType,
          });

        await recordAuditLog({
          userId,
          workspaceType,
          action: "TASK_CREATE_TOOL",
          resource: `task:${created.id}`,
          status: "success",
          metadata: { title: created.title, priority: created.priority },
        });

        return { ok: true, task: created };
      },
    }),

    list_tasks: tool({
      description:
        "List the user's recent tasks in the current workspace, optionally filtered by status.",
      inputSchema: z.object({
        status: z.enum(["pending", "in_progress", "completed"]).optional(),
        limit: z.number().int().min(1).max(15).default(8),
      }),
      execute: async ({ status, limit }) => {
        const conditions = [
          eq(tasks.userId, userId),
          eq(tasks.workspaceType, workspaceType),
        ];
        if (status) {
          conditions.push(eq(tasks.status, status));
        }

        const rows = await db
          .select({
            id: tasks.id,
            title: tasks.title,
            priority: tasks.priority,
            status: tasks.status,
            dueAt: tasks.dueAt,
          })
          .from(tasks)
          .where(and(...conditions))
          .orderBy(desc(tasks.updatedAt))
          .limit(limit);

        return { workspaceType, count: rows.length, tasks: rows };
      },
    }),

    search_memories: tool({
      description:
        "Search the user's saved memories in the current workspace for personal facts, preferences, or project context.",
      inputSchema: z.object({
        query: z.string().min(2).max(120),
      }),
      execute: async ({ query }) => {
        const pattern = `%${escapeIlikePattern(query.trim())}%`;
        const rows = await db
          .select({
            id: memories.id,
            title: memories.title,
            category: memories.category,
            content: memories.content,
            importance: memories.importance,
          })
          .from(memories)
          .where(
            and(
              eq(memories.userId, userId),
              eq(memories.workspaceType, workspaceType),
              or(ilike(memories.title, pattern), ilike(memories.content, pattern))
            )
          )
          .orderBy(desc(memories.importance), desc(memories.updatedAt))
          .limit(5);

        return { workspaceType, count: rows.length, memories: rows };
      },
    }),

    complete_task: tool({
      description:
        "Mark an existing task as completed in the current workspace by its task ID.",
      inputSchema: z.object({
        taskId: z.string().uuid(),
      }),
      execute: async ({ taskId }) => {
        const [updated] = await db
          .update(tasks)
          .set({ status: "completed", updatedAt: new Date() })
          .where(
            and(
              eq(tasks.id, taskId),
              eq(tasks.userId, userId),
              eq(tasks.workspaceType, workspaceType)
            )
          )
          .returning({ id: tasks.id, title: tasks.title, status: tasks.status });

        if (!updated) {
          return { ok: false, error: "Task not found in this workspace." };
        }
        await recordAuditLog({
          userId,
          action: "TASK_COMPLETE_TOOL",
          resource: `task:${updated.id}`,
          status: "success",
          workspaceType,
        });
        return { ok: true, task: updated };
      },
    }),

    update_task: tool({
      description:
        "Update an existing task title, priority, or status in the current workspace.",
      inputSchema: z.object({
        taskId: z.string().uuid(),
        title: z.string().trim().min(2).max(200).optional(),
        priority: z.enum(["low", "medium", "high"]).optional(),
        status: z.enum(["pending", "in_progress", "completed"]).optional(),
      }),
      execute: async ({ taskId, title, priority, status }) => {
        const patch: { title?: string; priority?: string; status?: string; updatedAt: Date } = {
          updatedAt: new Date(),
        };
        if (title !== undefined) patch.title = title;
        if (priority !== undefined) patch.priority = priority;
        if (status !== undefined) patch.status = status;

        const [updated] = await db
          .update(tasks)
          .set(patch)
          .where(
            and(
              eq(tasks.id, taskId),
              eq(tasks.userId, userId),
              eq(tasks.workspaceType, workspaceType)
            )
          )
          .returning({
            id: tasks.id,
            title: tasks.title,
            priority: tasks.priority,
            status: tasks.status,
          });

        if (!updated) {
          return { ok: false, error: "Task not found in this workspace." };
        }
        await recordAuditLog({
          userId,
          action: "TASK_UPDATE_TOOL",
          resource: `task:${updated.id}`,
          status: "success",
          workspaceType,
        });
        return { ok: true, task: updated };
      },
    }),

    save_memory: tool({
      description:
        "Save an enduring user preference, fact, or project note into long-term memory for the current workspace.",
      inputSchema: z.object({
        title: z.string().trim().min(2).max(120),
        category: z.string().trim().min(2).max(60).default("general"),
        content: z.string().trim().min(3).max(2000),
        importance: z.number().int().min(1).max(5).default(3),
      }),
      execute: async ({ title, category, content, importance }) => {
        const [created] = await db
          .insert(memories)
          .values({
            userId,
            workspaceType,
            title,
            category,
            content,
            importance,
          })
          .returning({
            id: memories.id,
            title: memories.title,
            category: memories.category,
            importance: memories.importance,
          });

        await recordAuditLog({
          userId,
          action: "MEMORY_CREATE_TOOL",
          resource: `memory:${created.id}`,
          status: "success",
          workspaceType,
        });
        return { ok: true, memory: created };
      },
    }),

    web_search: tool({
      description:
        "Search the live web for up-to-date information, news, pricing, documentation, or comparisons. Returns verified titles, URLs, and snippets.",
      inputSchema: z.object({
        query: z.string().min(2).max(200),
      }),
      execute: async ({ query }) => {
        try {
          const res = await runLiveWebSearch(query);
          return { ok: true, provider: res.provider, results: res.results };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "Web search failed.",
          };
        }
      },
    }),

    scan_website: tool({
      description:
        "Scan a public http/https website URL for HTML SEO tags, security headers, sample broken links, and optionally Google PageSpeed Lighthouse scores or multi-page sitemap crawl.",
      inputSchema: z.object({
        url: z.string().min(8).max(300),
        includePageSpeed: z.boolean().default(false),
        includeCrawl: z.boolean().default(false),
      }),
      execute: async ({ url, includePageSpeed, includeCrawl }) => {
        const [htmlRes, psiRes, crawlRes] = await Promise.allSettled([
          scanPublicWebsite(url),
          includePageSpeed ? fetchPageSpeedInsights(url) : Promise.resolve(null),
          includeCrawl ? crawlSitePages(url, 6) : Promise.resolve(null),
        ]);

        return {
          htmlScan:
            htmlRes.status === "fulfilled"
              ? htmlRes.value
              : { error: htmlRes.reason instanceof Error ? htmlRes.reason.message : "HTML scan failed." },
          pageSpeed:
            psiRes.status === "fulfilled"
              ? psiRes.value
              : { error: psiRes.reason instanceof Error ? psiRes.reason.message : "PageSpeed failed." },
          siteCrawl:
            crawlRes.status === "fulfilled"
              ? crawlRes.value
              : { error: crawlRes.reason instanceof Error ? crawlRes.reason.message : "Crawl failed." },
        };
      },
    }),
  };
}
