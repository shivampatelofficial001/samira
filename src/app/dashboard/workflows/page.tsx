"use client";

import { useEffect, useState } from "react";
import { Play, Plus, ShieldCheck, Workflow } from "lucide-react";

interface WorkflowItem {
  id: string;
  workspaceType: string;
  name: string;
  triggerType: string;
  steps: Array<{ action: string; detail?: string }>;
  requiresApproval: number;
}

interface WorkflowRunItem {
  id: string;
  workflowId: string;
  status: string;
  logs: string[];
  createdAt: string;
}

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [runs, setRuns] = useState<WorkflowRunItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [stepAction, setStepAction] = useState("");
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/workflows")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setWorkflows(data.workflows ?? []);
          setRuns(data.runs ?? []);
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
    if (!name.trim() || !stepAction.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: "business",
          name: name.trim(),
          triggerType: "manual",
          requiresApproval,
          steps: [{ action: stepAction.trim() }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setWorkflows((prev) => [data.workflow, ...prev]);
        setName("");
        setStepAction("");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRun(id: string) {
    const res = await fetch(`/api/workflows/${id}/run`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setRuns((prev) => [data.run, ...prev]);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D3E7C]/70">
          <Workflow className="h-3.5 w-3.5 text-[#1579E6]" /> Workflow Engine
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44] mt-0.5">
          Automated Workflows
        </h1>
        <p className="text-sm text-[#0D3E7C]/75 mt-1">
          Build controlled multi-step workflows with Action Guardian approval
          checkpoints.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl p-5 border border-[#CCE9FF] space-y-3"
      >
        <h2 className="text-sm font-semibold text-[#0A1F44]">
          Create New Workflow
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workflow Name (e.g., Weekly Client Digest)"
            className="rounded-xl border border-[#CCE9FF] bg-[#F4F8FF] px-3 py-2 text-sm outline-none focus:border-[#1579E6] focus:bg-white"
          />
          <input
            type="text"
            required
            value={stepAction}
            onChange={(e) => setStepAction(e.target.value)}
            placeholder="Primary Step (e.g., Summarize open tasks)"
            className="rounded-xl border border-[#CCE9FF] bg-[#F4F8FF] px-3 py-2 text-sm outline-none focus:border-[#1579E6] focus:bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs text-[#0D3E7C]">
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
              className="rounded border-[#CCE9FF]"
            />
            Require Action Guardian approval before execution
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1579E6] text-white px-4 py-2 text-xs font-semibold hover:bg-[#0D3E7C]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? "Creating..." : "Create Workflow"}</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="bg-white rounded-2xl p-6 text-xs text-[#0D3E7C]/70 border border-[#CCE9FF]">
          Loading workflows...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="bg-white rounded-2xl p-5 border border-[#CCE9FF] space-y-3">
            <h2 className="text-sm font-semibold text-[#0A1F44]">
              Configured Workflows
            </h2>
            {workflows.length === 0 ? (
              <p className="text-xs text-[#0D3E7C]/60">No workflows yet.</p>
            ) : (
              workflows.map((wf) => (
                <div
                  key={wf.id}
                  className="rounded-xl border border-[#CCE9FF]/70 bg-[#F4F8FF] p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0A1F44] truncate">
                      {wf.name}
                    </p>
                    <p className="text-[11px] text-[#0D3E7C]/70 truncate">
                      {wf.steps[0]?.action ?? "1 step"} •{" "}
                      {wf.requiresApproval === 1 ? "Approval gated" : "Auto"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRun(wf.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1579E6] text-white px-2.5 py-1.5 text-[11px] font-semibold shrink-0"
                  >
                    <Play className="h-3 w-3" />
                    <span>Run</span>
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#CCE9FF] space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1579E6]" />
              <h2 className="text-sm font-semibold text-[#0A1F44]">
                Execution History
              </h2>
            </div>
            {runs.length === 0 ? (
              <p className="text-xs text-[#0D3E7C]/60">No runs recorded yet.</p>
            ) : (
              runs.map((run) => (
                <div
                  key={run.id}
                  className="rounded-xl border border-[#CCE9FF]/60 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#0D3E7C]">
                      {run.logs[0] ?? "Executed"}
                    </span>
                    <span className="rounded-full bg-[#EEF6FF] border border-[#CCE9FF] px-2 py-0.5 text-[10px] font-semibold text-[#1579E6]">
                      {run.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
