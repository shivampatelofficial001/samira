"use client";

import { useEffect, useState } from "react";
import { FolderGit2, GitBranch, Plus, Trash2 } from "lucide-react";

interface ProjectItem {
  id: string;
  name: string;
  serviceLine: string;
  clientName: string | null;
  status: "planning" | "active" | "review" | "completed";
  githubRepo: string | null;
  summary: string | null;
}

interface RepoInspection {
  repo: {
    fullName: string;
    private: boolean;
    defaultBranch: string;
    openIssues: number;
  };
  recentCommits: Array<{ sha: string; message: string }>;
}

export function BusinessProjectsBoard() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [serviceLine, setServiceLine] = useState("SaaS Products");
  const [clientName, setClientName] = useState("");
  const [githubRepo, setGithubRepo] = useState("");
  const [saving, setSaving] = useState(false);

  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [inspections, setInspections] = useState<Record<string, RepoInspection>>({});
  const [inspectErrors, setInspectErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/projects")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.projects) {
          setProjects(data.projects);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          serviceLine,
          clientName: clientName.trim() || undefined,
          githubRepo: githubRepo.trim() || undefined,
          status: "active",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setProjects((prev) =>
          prev.some((p) => p.id === data.project.id)
            ? prev
            : [data.project, ...prev]
        );
        setName("");
        setClientName("");
        setGithubRepo("");
        setShowForm(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(
    id: string,
    status: "planning" | "active" | "review" | "completed"
  ) {
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status } : p))
      );
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  }

  async function inspectRepo(project: ProjectItem) {
    if (!project.githubRepo) return;
    setInspectingId(project.id);
    setInspectErrors((prev) => ({ ...prev, [project.id]: "" }));
    try {
      const res = await fetch(
        `/api/github/repo?repo=${encodeURIComponent(project.githubRepo)}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "GitHub inspection failed.");
      }
      setInspections((prev) => ({ ...prev, [project.id]: data }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to inspect repo.";
      setInspectErrors((prev) => ({ ...prev, [project.id]: msg }));
    } finally {
      setInspectingId(null);
    }
  }

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#D6D3CD] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderGit2 className="h-4 w-4 text-[#4A4945]" />
          <h2 className="text-sm font-semibold text-[#18181B]">
            Projects &amp; GitHub Sync
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#A04E32] hover:bg-[#884028] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-3 py-1.5 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Project</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[#D6D3CD] bg-[#FAFBFD] p-4 space-y-3"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project Name (e.g., Samira AI OS)"
            className="w-full rounded-lg border border-[#D6D3CD] bg-white px-3 py-2 text-sm outline-none"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={serviceLine}
              onChange={(e) => setServiceLine(e.target.value)}
              className="rounded-lg border border-[#D6D3CD] bg-white px-3 py-2 text-xs outline-none"
            >
              <option>Website Development</option>
              <option>ERP Systems</option>
              <option>SaaS Products</option>
              <option>AI Automation</option>
              <option>Business Software Solutions</option>
            </select>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Client / Internal (optional)"
              className="rounded-lg border border-[#D6D3CD] bg-white px-3 py-2 text-xs outline-none"
            />
          </div>
          <input
            type="text"
            value={githubRepo}
            onChange={(e) => setGithubRepo(e.target.value)}
            placeholder="GitHub Repo (e.g., shivampatelofficial001/samira)"
            className="w-full rounded-lg border border-[#D6D3CD] bg-white px-3 py-2 text-xs font-sans tabular-nums outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-[#D6D3CD] bg-white px-3 py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#A04E32] hover:bg-[#884028] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-3.5 py-1.5 text-xs font-medium"
            >
              {saving ? "Saving..." : "Save Project"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-[#6B6963]">Loading projects...</p>
      ) : projects.length === 0 ? (
        <p className="text-xs text-[#6B6963] py-2">
          No projects tracked yet. Add a project to link tasks and GitHub
          repositories.
        </p>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => {
            const info = inspections[project.id];
            const err = inspectErrors[project.id];

            return (
              <div
                key={project.id}
                className="rounded-xl border border-[#D6D3CD] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                        {project.serviceLine}
                      </span>
                      {project.clientName && (
                        <span className="text-[11px] text-[#6B6963]">
                          • {project.clientName}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#18181B] mt-1.5">
                      {project.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={project.status}
                      onChange={(e) =>
                        handleStatusChange(
                          project.id,
                          e.target.value as ProjectItem["status"]
                        )
                      }
                      className="rounded-lg border border-[#D6D3CD] bg-[#F3F2EF] px-2 py-1 text-[11px] font-medium"
                    >
                      <option value="planning">Planning</option>
                      <option value="active">Active</option>
                      <option value="review">Review</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete(project.id)}
                      aria-label="Delete project"
                      className="text-neutral-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {project.githubRepo && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-sans tabular-nums text-[#6B6963]">
                      <GitBranch className="h-3 w-3" />
                      {project.githubRepo}
                    </span>
                    <button
                      type="button"
                      onClick={() => inspectRepo(project)}
                      disabled={inspectingId === project.id}
                      className="rounded-lg border border-[#D6D3CD] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4A4945] hover:bg-[#F5ECE8]"
                    >
                      {inspectingId === project.id
                        ? "Checking..."
                        : "Inspect GitHub"}
                    </button>
                  </div>
                )}

                {err && <p className="text-[11px] text-red-600">{err}</p>}

                {info && (
                  <div className="rounded-lg bg-[#F3F2EF] border border-[#D6D3CD]/70 p-3 text-[11px] space-y-1.5">
                    <div className="flex items-center justify-between font-sans tabular-nums text-[#4A4945]">
                      <span>Branch: {info.repo.defaultBranch}</span>
                      <span>Open issues: {info.repo.openIssues}</span>
                    </div>
                    {info.recentCommits.map((c) => (
                      <div key={c.sha} className="text-[#4A4945] truncate">
                        <span className="font-sans tabular-nums text-neutral-400 mr-1.5">
                          {c.sha}
                        </span>
                        {c.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
