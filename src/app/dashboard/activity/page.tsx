"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Cpu, History, RefreshCw, ShieldCheck, Workflow } from "lucide-react";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  StatusBadge,
  SurfaceCard,
} from "@/components/ui/LuxuryPrimitives";

interface ActivityData {
  audits: Array<{
    id: string;
    action: string;
    resource: string | null;
    status: string;
    workspaceType: string | null;
    createdAt: string;
  }>;
  executions: Array<{
    id: string;
    agentId: string;
    agentName: string;
    intent: string;
    workspaceType: string;
    status: string;
    durationMs: number;
    createdAt: string;
  }>;
  workflowRuns: Array<{
    id: string;
    workflowId: string;
    status: string;
    errorMessage: string | null;
    createdAt: string;
    completedAt: string | null;
  }>;
}

export default function ActivityCenterPage() {
  const [data, setData] = useState<ActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"audits" | "agents" | "workflows">("audits");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/activity", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load activity feed.");
      const json = (await res.json()) as ActivityData;
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/activity", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load activity feed.");
        const json = (await res.json()) as ActivityData;
        if (active) setData(json);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load activity.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Activity Center"
        description="Unified audit trail, agent orchestration logs, and workflow execution history."
        actions={
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CD] bg-white hover:border-[#A04E32]/50 px-3 py-2 text-xs font-medium text-[#18181B] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      <div className="inline-flex rounded-lg border border-[#D6D3CD] bg-white p-1">
        {[
          { id: "audits", label: "Audit Trail", icon: ShieldCheck },
          { id: "agents", label: "Agent Executions", icon: Cpu },
          { id: "workflows", label: "Workflow Runs", icon: Workflow },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as "audits" | "agents" | "workflows")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[#A04E32] text-white"
                  : "text-[#4A4945] hover:text-[#18181B]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <SurfaceCard className="p-6">
          <div className="h-24 rounded-lg bg-[#FAF9F7] animate-pulse" />
        </SurfaceCard>
      ) : !data ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No activity recorded"
          description="Actions, agent executions, and workflow runs will appear here."
        />
      ) : (
        <SurfaceCard className="divide-y divide-[#D6D3CD]">
          {tab === "audits" &&
            (data.audits.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B6963]">
                No audit logs yet.
              </div>
            ) : (
              data.audits.map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-sans tabular-nums font-semibold text-[#18181B] truncate">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-[#6B6963] truncate">
                      {log.resource ?? "system"} · {log.workspaceType ?? "global"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge
                      variant={log.status === "success" ? "success" : "danger"}
                    >
                      {log.status}
                    </StatusBadge>
                    <span className="text-[11px] font-sans tabular-nums text-[#6B6963]">
                      {new Date(log.createdAt).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              ))
            ))}

          {tab === "agents" &&
            (data.executions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B6963]">
                No agent executions yet.
              </div>
            ) : (
              data.executions.map((ex) => (
                <div
                  key={ex.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#18181B]">
                      {ex.agentName}
                    </p>
                    <p className="text-[11px] text-[#6B6963] truncate">
                      {ex.workspaceType} · intent: {ex.intent} · {ex.durationMs}ms
                    </p>
                  </div>
                  <StatusBadge
                    variant={ex.status === "completed" ? "success" : "danger"}
                  >
                    {ex.status}
                  </StatusBadge>
                </div>
              ))
            ))}

          {tab === "workflows" &&
            (data.workflowRuns.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B6963]">
                No workflow runs yet.
              </div>
            ) : (
              data.workflowRuns.map((run) => (
                <div
                  key={run.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-sans tabular-nums font-semibold text-[#18181B]">
                      Run {run.id.slice(0, 8)}
                    </p>
                    <p className="text-[11px] text-[#6B6963] truncate">
                      {run.errorMessage ?? "Executed via Workflow Engine"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
                    <Activity className="h-3.5 w-3.5 text-[#94A3B8]" />
                  </div>
                </div>
              ))
            ))}
        </SurfaceCard>
      )}
    </div>
  );
}
