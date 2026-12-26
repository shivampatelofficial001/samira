import { checkDbRateLimit, extractClientIp } from "@/lib/validation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { proposeGuardedAction } from "@/lib/guardian/engine";
import { isOwnerSession, isSafeGithubRepo, parseJsonBody } from "@/lib/validation";


const createIssueSchema = z.object({
  repo: z.string().trim().min(3).max(120),
  title: z.string().trim().min(2).max(180),
  body: z.string().trim().max(2000).optional(),
});

export async function GET(request: Request) {
  const rlOk = await checkDbRateLimit({ action: ["GITHUB_REPO_CALL"], ipAddress: extractClientIp(request), maxAttempts: 20, windowMinutes: 15 });
  if (!rlOk) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isOwnerSession(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const listMode = searchParams.get("list") === "1";

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Samira-AI-OS",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  if (listMode) {
    if (!process.env.GITHUB_TOKEN) {
      return NextResponse.json({ repos: [], needsToken: true });
    }
    try {
      const res = await fetch(
        "https://api.github.com/user/repos?sort=updated&per_page=40",
        { headers, signal: AbortSignal.timeout(5000) }
      );
      if (!res.ok) {
        return NextResponse.json({ repos: [], error: `GitHub API error (${res.status})` });
      }
      const list = await res.json();
      const repos = Array.isArray(list)
        ? list.map(
            (r: {
              full_name?: string;
              private?: boolean;
              default_branch?: string;
              pushed_at?: string;
            }) => ({
              fullName: r.full_name ?? "",
              private: Boolean(r.private),
              defaultBranch: r.default_branch ?? "main",
              updatedAt: r.pushed_at ?? "",
            })
          )
        : [];
      return NextResponse.json({ repos });
    } catch {
      return NextResponse.json({ repos: [], error: "Failed to list repositories." });
    }
  }

  const repo = searchParams.get("repo")?.trim() ?? "";
  if (!isSafeGithubRepo(repo)) {
    return NextResponse.json(
      { error: "Provide repo in owner/name format." },
      { status: 400 }
    );
  }

  const [owner, repoSlug] = repo.split("/");
  const encodedRepo = `${encodeURIComponent(owner)}/${encodeURIComponent(repoSlug)}`;

  try {
    const [repoRes, commitsRes, runsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${encodedRepo}`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }),
      fetch(`https://api.github.com/repos/${encodedRepo}/commits?per_page=3`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }),
      fetch(`https://api.github.com/repos/${encodedRepo}/actions/runs?per_page=5`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }),
    ]);

    if (!repoRes.ok) {
      return NextResponse.json(
        {
          error:
            repoRes.status === 404
              ? "Repository not found or private (set GITHUB_TOKEN in Vercel / .env.local)."
              : `GitHub API error (${repoRes.status})`,
        },
        { status: repoRes.status }
      );
    }

    const repoData = await repoRes.json();
    const commitsData = commitsRes.ok ? await commitsRes.json() : [];
    const runsPayload = runsRes.ok ? await runsRes.json() : null;
    const rawRuns = Array.isArray(runsPayload?.workflow_runs)
      ? runsPayload.workflow_runs
      : [];

    return NextResponse.json({
      repo: {
        fullName: repoData.full_name,
        private: repoData.private,
        defaultBranch: repoData.default_branch,
        openIssues: repoData.open_issues_count,
        updatedAt: repoData.pushed_at,
      },
      recentCommits: Array.isArray(commitsData)
        ? commitsData.map((c: { sha?: string; commit?: { message?: string } }) => ({
            sha: (c.sha ?? "").slice(0, 7),
            message: (c.commit?.message ?? "").split("\n")[0],
          }))
        : [],
      recentRuns: rawRuns.map(
        (run: {
          name?: string;
          status?: string;
          conclusion?: string | null;
          head_branch?: string;
          updated_at?: string;
        }) => ({
          name: run.name ?? "Workflow",
          status: run.status ?? "unknown",
          conclusion: run.conclusion ?? null,
          branch: run.head_branch ?? "",
          updatedAt: run.updated_at ?? "",
        })
      ),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to reach GitHub API." },
      { status: 502 }
    );
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isOwnerSession(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = await parseJsonBody(request, createIssueSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const { repo, title, body } = parsed.data;
  if (!isSafeGithubRepo(repo)) {
    return NextResponse.json(
      { error: "Provide repo in owner/name format." },
      { status: 400 }
    );
  }

  const created = await proposeGuardedAction({
    userId: session.user.id,
    workspaceType: "business",
    actionType: "create_github_issue",
    title: `Create GitHub Issue in ${repo}: ${title}`,
    previewPayload: { repo, title, body: body ?? "" },
  });

  return NextResponse.json({
    queued: true,
    approvalId: created.id,
    message: "Queued in Action Guardian for your approval.",
  });
}
