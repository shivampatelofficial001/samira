"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { GitBranch, GitCommit, Plus, RefreshCw } from "lucide-react";

interface RepoPulse {
  repo: {
    fullName: string;
    private: boolean;
    defaultBranch: string;
    openIssues: number;
    updatedAt: string;
  };
  recentCommits: Array<{ sha: string; message: string }>;
}

interface RepoOption {
  fullName: string;
  private: boolean;
}

export function GitHubPulseCard() {
  const [repoName, setRepoName] = useState("shivampatelofficial001/samira");
  const [reposList, setReposList] = useState<RepoOption[]>([]);
  const [data, setData] = useState<RepoPulse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueTitle, setIssueTitle] = useState("");
  const [issueBody, setIssueBody] = useState("");
  const [queuing, setQueuing] = useState(false);
  const [queuedMsg, setQueuedMsg] = useState<string | null>(null);

  const loadRepo = useCallback(async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/github/repo?repo=${encodeURIComponent(clean)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setData(null);
        setError(json?.error ?? `GitHub error (${res.status})`);
        return;
      }
      setData(json);
    } catch {
      setError("Failed to fetch repository status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/github/repo?list=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.repos)) {
          setReposList(json.repos);
        }
      })
      .catch(() => {});

    fetch(
      `/api/github/repo?repo=${encodeURIComponent("shivampatelofficial001/samira")}`
    )
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok) {
          setData(json);
        } else {
          setError(json?.error ?? null);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  async function handleProposeIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!issueTitle.trim() || queuing) return;
    setQueuing(true);
    setQueuedMsg(null);
    try {
      const res = await fetch("/api/github/repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repoName.trim(),
          title: issueTitle.trim(),
          body: issueBody.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setIssueTitle("");
        setIssueBody("");
        setIssueOpen(false);
        setQueuedMsg(json?.message ?? "Queued in Action Guardian.");
      } else {
        setError(json?.error ?? "Failed to queue issue.");
      }
    } finally {
      setQueuing(false);
    }
  }

  return (
    <section
      aria-label="GitHub Repo Pulse"
      className="bg-white border border-[#D6D3CD] rounded-[24px] p-5 shadow-[0_6px_24px_-8px_rgba(11,28,48,0.06)] space-y-4"
    >
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#F5ECE8] text-[#884028]">
            <GitBranch className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-display text-[19px] font-medium text-[#18181B]">
              GitHub Repository Pulse
            </h2>
            <p className="text-xs text-[#6B6963]">
              Live branch, commits, and Guardian-approved issues
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadRepo(repoName);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          {reposList.length > 0 && (
            <select
              aria-label="Select GitHub repository"
              value={reposList.some((r) => r.fullName === repoName) ? repoName : ""}
              onChange={(e) => {
                const next = e.target.value;
                if (next) {
                  setRepoName(next);
                  void loadRepo(next);
                }
              }}
              className="rounded-full border border-[#D6D3CD] bg-[#F3F2EF]/80 px-3.5 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#A04E32] max-w-[210px]"
            >
              <option value="" disabled>
                All Repositories ({reposList.length})
              </option>
              {reposList.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName} {r.private ? "(Private)" : ""}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={repoName}
            onChange={(e) => setRepoName(e.target.value)}
            placeholder="owner/repo"
            className="rounded-full border border-[#D6D3CD] bg-[#F3F2EF]/60 px-3.5 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#A04E32] focus:bg-white w-44 sm:w-52"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] hover:bg-[#A04E32] text-white px-3.5 py-1.5 text-xs font-medium disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => setIssueOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-[#F5ECE8] hover:opacity-90 text-[#884028] px-3 py-1.5 text-xs font-medium transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Issue</span>
          </button>
        </form>
      </header>

      {queuedMsg && (
        <div className="rounded-2xl bg-[#F8F2E4] border border-[#A04E32]/35 px-4 py-2.5 text-xs text-[#7A5610] flex items-center justify-between gap-2">
          <span>{queuedMsg}</span>
          <Link href="/dashboard/notifications" className="font-semibold underline">
            Review in Guardian
          </Link>
        </div>
      )}

      {issueOpen && (
        <form
          onSubmit={handleProposeIssue}
          className="rounded-2xl bg-[#F3F2EF]/80 border border-[#D6D3CD] p-4 space-y-2.5"
        >
          <input
            type="text"
            required
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder={`Issue title for ${repoName}`}
            className="w-full rounded-xl border border-[#D6D3CD] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#A04E32]"
          />
          <textarea
            rows={2}
            value={issueBody}
            onChange={(e) => setIssueBody(e.target.value)}
            placeholder="Optional description..."
            className="w-full rounded-xl border border-[#D6D3CD] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#A04E32]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIssueOpen(false)}
              className="rounded-full px-3 py-1.5 text-xs text-[#6B6963]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={queuing}
              className="rounded-full bg-[#A04E32] text-white px-4 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              {queuing ? "Queuing..." : "Queue via Guardian"}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-2xl bg-[#F8F2E4] border border-[#A04E32]/35 px-4 py-2.5 text-xs text-[#7A5610]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[#F5ECE8] text-[#884028] px-3 py-1 font-medium">
              {data.repo.fullName}
            </span>
            <span className="rounded-full bg-[#F3F2EF] border border-[#D6D3CD] text-[#4A4945] px-3 py-1">
              Branch: {data.repo.defaultBranch}
            </span>
            <span className="rounded-full bg-[#F3F2EF] border border-[#D6D3CD] text-[#4A4945] px-3 py-1 tabular-nums">
              Open Issues: {data.repo.openIssues}
            </span>
          </div>

          {data.recentCommits.length > 0 && (
            <ul className="space-y-1.5">
              {data.recentCommits.map((c) => (
                <li
                  key={c.sha}
                  className="flex items-center gap-2.5 rounded-xl bg-[#F3F2EF]/60 border border-[#D6D3CD] px-3 py-2 text-xs"
                >
                  <GitCommit className="w-3.5 h-3.5 text-[#884028] shrink-0" />
                  <span className="font-sans tabular-nums font-semibold text-[#884028] shrink-0">
                    {c.sha}
                  </span>
                  <span className="text-[#18181B] truncate">{c.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
