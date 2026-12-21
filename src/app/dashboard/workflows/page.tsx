"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Play, Plus, ShieldCheck, Workflow, XCircle } from "lucide-react";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  StatusBadge,
  SurfaceCard,
} from "@/components/ui/LuxuryPrimitives";

interface WorkflowItem {
  id: string;
  name: string;
  workspaceType: string;
  triggerType: string;
  requiresApproval: number;
  steps: Array<{ action?: string; detail?: string }>;
  lastRunAt: string | null;
}

interface StepResult {
  stepIndex: number;
  name: string;
  type: string;
  status: "completed" | "failed" | "skipped";
  attempts: number;
  durationMs: number;
  output?: string;
  error?: string;
}

interface WorkflowRunItem {
  id: string;
  workflowId: string;
  status: string;
  logs: string[];
  stepResults?: StepResult[];
  errorMessage?: string | null;
  createdAt: string;
}

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [runs, setRuns] = useState<WorkflowRunItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [stepAction, setStepAction] = useState("create_task");
  const [stepDetail, setStepDetail] = useState("");
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/workflows", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load workflows.");
      const data = await res.json();
      setWorkflows(data.workflows ?? []);
      setRuns(data.runs ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workflows.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/workflows", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load workflows.");
        const data = await res.json();
        if (active) {
          setWorkflows(data.workflows ?? []);
          setRuns(data.runs ?? []);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load workflows.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          workspaceType: "business",
          triggerType: "manual",
          requiresApproval,
          steps: [
            {
              action: stepAction,
              detail: stepDetail.trim() || `${name.trim()} execution step`,
            },
          ],
        }),
      });
      if (!res.ok) throw new Error("Failed to create workflow.");
      setName("");
      setStepDetail("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create workflow.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRun = async (id: string) => {
    try {
      const res = await fetch(`/api/workflows/${id}/run`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to trigger workflow.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to trigger workflow.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Workflow Studio"
        description="Sequential step execution with per-step logs, retries, timeouts, and Action Guardian approval gates."
      />

      {error ? <ErrorBanner message={error} /> : null}

      <SurfaceCard className="p-5">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
            <Plus className="h-4 w-4 text-[#A04E32]" />
            <span>Create Executable Workflow</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Workflow name (e.g. Daily Standup Prep)"
              className="rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#A04E32]"
            />
            <select
              value={stepAction}
              onChange={(e) => setStepAction(e.target.value)}
              className="rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#A04E32]"
            >
              <option value="create_task">Step: Create Workspace Task</option>
              <option value="generate_briefing">Step: Generate Workspace Briefing</option>
              <option value="save_memory">Step: Save Workspace Memory</option>
              <option value="audit_checkpoint">Step: Record Audit Checkpoint</option>
            </select>
            <input
              type="text"
              value={stepDetail}
              onChange={(e) => setStepDetail(e.target.value)}
              placeholder="Step detail / task title..."
              className="rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B] outline-none focus:border-[#A04E32]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#4A4945] cursor-pointer">
              <input
                type="checkbox"
                checked={requiresApproval}
                onChange={(e) => setRequiresApproval(e.target.checked)}
                className="accent-[#A04E32]"
              />
              <span>Require Action Guardian approval before execution</span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A04E32] hover:bg-[#884028] text-white px-4 py-2 text-xs font-medium disabled:opacity-50 transition"
            >
              <Workflow className="h-3.5 w-3.5" />
              <span>{submitting ? "Creating..." : "Create Workflow"}</span>
            </button>
          </div>
        </form>
      </SurfaceCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SurfaceCard className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#18181B]">
            Configured Workflows
          </h2>
          {loading ? (
            <div className="h-24 rounded-lg bg-[#FAF9F7] animate-pulse" />
          ) : workflows.length === 0 ? (
            <EmptyState
              icon={<Workflow className="h-5 w-5" />}
              title="No workflows configured"
              description="Create a workflow above to run automated steps with Guardian oversight."
            />
          ) : (
            <div className="space-y-2.5">
              {workflows.map((wf) => (
                <div
                  key={wf.id}
                  className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#18181B] truncate">
                      {wf.name}
                    </p>
                    <p className="text-[11px] text-[#6B6963] mt-0.5">
                      {wf.workspaceType} · {wf.steps.length} step(s) ·{" "}
                      {wf.requiresApproval === 1
                        ? "Guardian gated"
                        : "Direct execution"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRun(wf.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#A04E32] hover:bg-[#884028] text-white px-3 py-1.5 text-xs font-medium shrink-0 transition"
                  >
                    <Play className="h-3 w-3" />
                    <span>Run</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#A04E32]" />
            <h2 className="text-sm font-semibold text-[#18181B]">
              Recent Execution Runs
            </h2>
          </div>
          {runs.length === 0 ? (
            <p className="text-xs text-[#6B6963]">No workflow runs recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {runs.map((run) => (
                <div
                  key={run.id}
                  className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans tabular-nums text-[11px] font-semibold text-[#18181B]">
                      Run {run.id.slice(0, 8)}
                    </span>
                    <StatusBadge
                      variant={
                        run.status === "completed"
                          ? "success"
                          : run.status === "failed"
                          ? "danger"
                          : "gold"
                      }
                    >
                      {run.status}
                    </StatusBadge>
                  </div>

                  {run.errorMessage ? (
                    <p className="text-[11px] text-[#B91C1C]">
                      {run.errorMessage}
                    </p>
                  ) : null}

                  {Array.isArray(run.stepResults) && run.stepResults.length > 0 ? (
                    <div className="space-y-1 pt-1">
                      {run.stepResults.map((sr) => (
                        <div
                          key={sr.stepIndex}
                          className="flex items-center justify-between gap-2 text-[11px] bg-white border border-[#D6D3CD] rounded-md px-2.5 py-1.5"
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            {sr.status === "completed" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-[#B91C1C] shrink-0" />
                            )}
                            <span className="truncate font-medium text-[#18181B]">
                              {sr.name}
                            </span>
                          </span>
                          <span className="font-sans tabular-nums text-[10px] text-[#6B6963] shrink-0">
                            {sr.attempts}x · {sr.durationMs}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="space-y-0.5 text-[11px] text-[#4A4945]">
                    {run.logs.slice(-3).map((line, i) => (
                      <p key={i} className="truncate">
                        • {line}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
