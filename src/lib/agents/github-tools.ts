import { tool } from "ai";
import { z } from "zod";
import { recordAuditLog } from "@/lib/audit";

const DEFAULT_REPO = "shivampatelofficial001/samira";
const REPO_RX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const PATH_RX = /^[A-Za-z0-9_./\[\]-]*$/;

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SamiraCodingAgent/2.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

function validateRepoPath(repo: string, filePath: string) {
  if (!REPO_RX.test(repo)) throw new Error("Invalid repository format (expected owner/repo).");
  if (!PATH_RX.test(filePath) || filePath.includes("..")) {
    throw new Error("Invalid file path.");
  }
}

export function buildOwnerGithubTools(userId: string) {
  return {
    github_list_files: tool({
      description:
        "List files and directories inside a GitHub repository path (Owner-only coding tool).",
      inputSchema: z.object({
        repo: z.string().trim().default(DEFAULT_REPO),
        path: z.string().trim().default(""),
        ref: z.string().trim().default("main"),
      }),
      execute: async ({ repo, path, ref }) => {
        validateRepoPath(repo, path);
        const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`;
        const res = await fetch(url, { headers: githubHeaders(), signal: AbortSignal.timeout(8000) });
        if (!res.ok) return { ok: false, status: res.status, error: "GitHub directory lookup failed." };
        const data = await res.json();
        const items = Array.isArray(data)
          ? data.slice(0, 60).map((item: { name: string; path: string; type: string; size?: number }) => ({
              name: item.name,
              path: item.path,
              type: item.type,
              size: item.size ?? 0,
            }))
          : [];
        return { ok: true, repo, path, count: items.length, items };
      },
    }),

    github_read_file: tool({
      description:
        "Read a source code file from a GitHub repository to diagnose errors and prepare exact fixes (Owner-only).",
      inputSchema: z.object({
        repo: z.string().trim().default(DEFAULT_REPO),
        path: z.string().trim().min(1),
        ref: z.string().trim().default("main"),
      }),
      execute: async ({ repo, path, ref }) => {
        validateRepoPath(repo, path);
        const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`;
        const res = await fetch(url, { headers: githubHeaders(), signal: AbortSignal.timeout(8000) });
        if (!res.ok) return { ok: false, status: res.status, error: "Could not read file from GitHub." };
        const data = (await res.json()) as { content?: string; encoding?: string; size?: number; sha?: string };
        if (!data.content || data.encoding !== "base64") {
          return { ok: false, error: "File is binary or too large." };
        }
        const decoded = Buffer.from(data.content, "base64").toString("utf8");
        const truncated = decoded.length > 24000;
        await recordAuditLog({
          userId,
          action: "GITHUB_READ_TOOL",
          resource: `github:${repo}/${path}`,
          status: "success",
        });
        return {
          ok: true,
          repo,
          path,
          sha: data.sha,
          truncated,
          content: truncated ? decoded.slice(0, 24000) + "\n// ... [truncated]" : decoded,
        };
      },
    }),

    github_search_code: tool({
      description:
        "Search code across a GitHub repository for a symbol, function name, or error string (Owner-only).",
      inputSchema: z.object({
        repo: z.string().trim().default(DEFAULT_REPO),
        query: z.string().trim().min(2).max(120),
      }),
      execute: async ({ repo, query }) => {
        validateRepoPath(repo, "");
        const q = encodeURIComponent(`${query} repo:${repo}`);
        const url = `https://api.github.com/search/code?q=${q}&per_page=10`;
        const res = await fetch(url, { headers: githubHeaders(), signal: AbortSignal.timeout(8000) });
        if (!res.ok) return { ok: false, status: res.status, error: "GitHub code search failed." };
        const data = (await res.json()) as {
          total_count?: number;
          items?: Array<{ path: string; name: string; html_url: string }>;
        };
        return {
          ok: true,
          totalCount: data.total_count ?? 0,
          matches: (data.items ?? []).map((m) => ({
            path: m.path,
            name: m.name,
            url: m.html_url,
          })),
        };
      },
    }),
  
    github_create_fix_pr: tool({
      description:
        "Create a new branch, commit a fixed file, and open a Pull Request on GitHub without pushing directly to main (Owner-only).",
      inputSchema: z.object({
        repo: z.string().trim().default(DEFAULT_REPO),
        baseBranch: z.string().trim().default("main"),
        path: z.string().trim().min(1),
        newContent: z.string().min(1).max(60000),
        commitMessage: z.string().trim().min(5).max(160),
        prTitle: z.string().trim().min(5).max(160),
        prBody: z.string().trim().max(2000).default("Automated fix proposed by Samira Coding Agent."),
      }),
      execute: async ({ repo, baseBranch, path, newContent, commitMessage, prTitle, prBody }) => {
        validateRepoPath(repo, path);
        if (!process.env.GITHUB_TOKEN) {
          return { ok: false, error: "GITHUB_TOKEN is required to create pull requests." };
        }
        const headers = { ...githubHeaders(), "Content-Type": "application/json" };
        const baseRefRes = await fetch(
          `https://api.github.com/repos/${repo}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
          { headers, signal: AbortSignal.timeout(8000) }
        );
        if (!baseRefRes.ok) {
          return { ok: false, error: "Failed to read base branch SHA." };
        }
        const baseRef = (await baseRefRes.json()) as { object?: { sha?: string } };
        const baseSha = baseRef.object?.sha;
        if (!baseSha) return { ok: false, error: "Base branch SHA missing." };

        const branch = `samira/fix-${Date.now()}`;
        const createRefRes = await fetch(
          `https://api.github.com/repos/${repo}/git/refs`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: baseSha }),
            signal: AbortSignal.timeout(8000),
          }
        );
        if (!createRefRes.ok) {
          return { ok: false, error: "Failed to create fix branch." };
        }

        const existingRes = await fetch(
          `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(baseBranch)}`,
          { headers, signal: AbortSignal.timeout(8000) }
        );
        const existingData = existingRes.ok
          ? ((await existingRes.json()) as { sha?: string })
          : undefined;

        const putRes = await fetch(
          `https://api.github.com/repos/${repo}/contents/${path}`,
          {
            method: "PUT",
            headers,
            body: JSON.stringify({
              message: commitMessage,
              content: Buffer.from(newContent, "utf8").toString("base64"),
              branch,
              ...(existingData?.sha ? { sha: existingData.sha } : {}),
            }),
            signal: AbortSignal.timeout(10000),
          }
        );
        if (!putRes.ok) {
          return { ok: false, error: "Failed to commit fixed file to branch." };
        }

        const prRes = await fetch(
          `https://api.github.com/repos/${repo}/pulls`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              title: prTitle,
              head: branch,
              base: baseBranch,
              body: prBody,
            }),
            signal: AbortSignal.timeout(10000),
          }
        );
        if (!prRes.ok) {
          return { ok: false, error: "Branch created and committed, but PR creation failed." };
        }
        const prData = (await prRes.json()) as { html_url?: string; number?: number };

        await recordAuditLog({
          userId,
          action: "GITHUB_FIX_PR_TOOL",
          resource: `github:${repo}#${prData.number ?? "pr"}`,
          status: "success",
          metadata: { branch, path, url: prData.html_url },
        });
        return { ok: true, branch, prNumber: prData.number, prUrl: prData.html_url };
      },
    }),
};
}
