import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isSafeGithubRepo } from "@/lib/validation";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
        "https://api.github.com/user/repos?sort=updated&per_page=40&affiliation=owner,collaborator,organization_member",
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

  try {
    const [repoRes, commitsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${repo}`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }),
      fetch(`https://api.github.com/repos/${repo}/commits?per_page=3`, {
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
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to reach GitHub API." },
      { status: 502 }
    );
  }
}
