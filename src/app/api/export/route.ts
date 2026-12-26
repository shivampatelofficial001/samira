import { checkDbRateLimit, extractClientIp } from "@/lib/validation";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { conversations, knowledgeDocs, memories, projects, tasks } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { parseJsonBody } from "@/lib/validation";

const exportSchema = z.object({
  format: z.enum(["JSON", "Markdown", "CSV"]).default("JSON"),
  scopes: z
    .array(z.enum(["conversations", "memories", "tasks", "projects", "knowledge"]))
    .min(1),
});

function sanitizeCsvCell(value: unknown): string {
  const s = String(value ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe}"`;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [convs, mems, tsks, projs, docs] = await Promise.all([
    db.select({ id: conversations.id }).from(conversations).where(eq(conversations.userId, userId)),
    db.select({ id: memories.id }).from(memories).where(eq(memories.userId, userId)),
    db.select({ id: tasks.id }).from(tasks).where(eq(tasks.userId, userId)),
    db.select({ id: projects.id }).from(projects).where(eq(projects.userId, userId)),
    db.select({ id: knowledgeDocs.id }).from(knowledgeDocs).where(eq(knowledgeDocs.userId, userId)),
  ]);

  return NextResponse.json({
    counts: {
      conversations: convs.length,
      memories: mems.length,
      tasks: tsks.length,
      projects: projs.length,
      knowledge: docs.length,
    },
  });
}

export async function POST(request: Request) {
  const rlOk = await checkDbRateLimit({ action: ["EXPORT_READ"], ipAddress: extractClientIp(request), maxAttempts: 10, windowMinutes: 15 });
  if (!rlOk) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, exportSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const userId = session.user.id;
  const { format, scopes } = parsed.data;
  const payload: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    owner: session.user.email,
  };

  if (scopes.includes("conversations")) {
    payload.conversations = await db
      .select({
        id: conversations.id,
        title: conversations.title,
        workspaceType: conversations.workspaceType,
        language: conversations.language,
        updatedAt: conversations.updatedAt,
      })
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt));
  }

  if (scopes.includes("memories")) {
    payload.memories = await db
      .select({
        id: memories.id,
        workspaceType: memories.workspaceType,
        category: memories.category,
        title: memories.title,
        content: memories.content,
        importance: memories.importance,
        createdAt: memories.createdAt,
      })
      .from(memories)
      .where(eq(memories.userId, userId))
      .orderBy(desc(memories.updatedAt));
  }

  if (scopes.includes("tasks")) {
    payload.tasks = await db
      .select({
        id: tasks.id,
        workspaceType: tasks.workspaceType,
        title: tasks.title,
        priority: tasks.priority,
        status: tasks.status,
        dueAt: tasks.dueAt,
      })
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(desc(tasks.createdAt));
  }

  if (scopes.includes("projects")) {
    payload.projects = await db
      .select({
        id: projects.id,
        name: projects.name,
        clientName: projects.clientName,
        status: projects.status,
        summary: projects.summary,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));
  }

  if (scopes.includes("knowledge")) {
    payload.knowledge = await db
      .select({
        id: knowledgeDocs.id,
        workspaceType: knowledgeDocs.workspaceType,
        title: knowledgeDocs.title,
        category: knowledgeDocs.category,
        content: knowledgeDocs.content,
        updatedAt: knowledgeDocs.updatedAt,
      })
      .from(knowledgeDocs)
      .where(eq(knowledgeDocs.userId, userId))
      .orderBy(desc(knowledgeDocs.updatedAt));
  }

  await recordAuditLog({
    userId,
    action: "DATA_EXPORT",
    resource: `export:${format}`,
    status: "success",
    metadata: { format, scopes },
  });

  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === "Markdown") {
    const lines = [`# SAMIRA Workspace Export (${dateTag})`, ""];
    if (Array.isArray(payload.conversations)) {
      lines.push("## Conversations");
      for (const c of payload.conversations as Array<{ title: string; workspaceType: string }>) {
        lines.push(`- **${c.title}** (${c.workspaceType})`);
      }
      lines.push("");
    }
    if (Array.isArray(payload.memories)) {
      lines.push("## Memory Center");
      for (const m of payload.memories as Array<{ title: string; content: string }>) {
        lines.push(`- **${m.title}**: ${m.content}`);
      }
      lines.push("");
    }
    if (Array.isArray(payload.tasks)) {
      lines.push("## Tasks");
      for (const t of payload.tasks as Array<{ title: string; status: string }>) {
        lines.push(`- [${t.status === "completed" ? "x" : " "}] ${t.title}`);
      }
      lines.push("");
    }
    if (Array.isArray(payload.projects)) {
      lines.push("## Projects");
      for (const p of payload.projects as Array<{ name: string; status: string }>) {
        lines.push(`- **${p.name}** (${p.status})`);
      }
      lines.push("");
    }
    if (Array.isArray(payload.knowledge)) {
      lines.push("## Knowledge Center");
      for (const d of payload.knowledge as Array<{ title: string; category: string }>) {
        lines.push(`- **${d.title}** [${d.category}]`);
      }
    }
    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="samira-export-${dateTag}.md"`,
      },
    });
  }

  if (format === "CSV") {
    const rows = ["type,workspace,title,detail"];
    if (Array.isArray(payload.conversations)) {
      for (const c of payload.conversations as Array<{ workspaceType: string; title: string; language: string }>) {
        rows.push([
          sanitizeCsvCell("conversation"),
          sanitizeCsvCell(c.workspaceType),
          sanitizeCsvCell(c.title),
          sanitizeCsvCell(c.language),
        ].join(","));
      }
    }
    if (Array.isArray(payload.memories)) {
      for (const m of payload.memories as Array<{ workspaceType: string; title: string; category: string }>) {
        rows.push([
          sanitizeCsvCell("memory"),
          sanitizeCsvCell(m.workspaceType),
          sanitizeCsvCell(m.title),
          sanitizeCsvCell(m.category),
        ].join(","));
      }
    }
    if (Array.isArray(payload.tasks)) {
      for (const t of payload.tasks as Array<{ workspaceType: string; title: string; status: string }>) {
        rows.push([
          sanitizeCsvCell("task"),
          sanitizeCsvCell(t.workspaceType),
          sanitizeCsvCell(t.title),
          sanitizeCsvCell(t.status),
        ].join(","));
      }
    }
    if (Array.isArray(payload.projects)) {
      for (const p of payload.projects as Array<{ name: string; status: string }>) {
        rows.push([
          sanitizeCsvCell("project"),
          sanitizeCsvCell("business"),
          sanitizeCsvCell(p.name),
          sanitizeCsvCell(p.status),
        ].join(","));
      }
    }
    if (Array.isArray(payload.knowledge)) {
      for (const d of payload.knowledge as Array<{ workspaceType: string; title: string; category: string }>) {
        rows.push([
          sanitizeCsvCell("knowledge"),
          sanitizeCsvCell(d.workspaceType),
          sanitizeCsvCell(d.title),
          sanitizeCsvCell(d.category),
        ].join(","));
      }
    }
    return new NextResponse(rows.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="samira-export-${dateTag}.csv"`,
      },
    });
  }

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="samira-export-${dateTag}.json"`,
    },
  });
}
