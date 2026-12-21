"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Cpu,
  Database,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

interface DiagnosticsData {
  checkedAt: string;
  database: { healthy: boolean; latencyMs: number };
  ai: {
    providers: string[];
    defaultProvider: string;
    usedToday: number;
    limit: number;
    warning80: boolean;
  };
  security24h: { deniedCount: number; errorCount: number };
  recentAudits: Array<{
    id: string;
    action: string;
    resource: string | null;
    status: string;
    workspaceType: string | null;
    createdAt: string;
  }>;
  recentAgents: Array<{
    id: string;
    agentName: string;
    intent: string;
    status: string;
    durationMs: number;
    workspaceType: string;
    createdAt: string;
  }>;
}

export default function DiagnosticsPage() {
  const [data, setData] = useState<DiagnosticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/diagnostics", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load diagnostics.");
      const json = (await res.json()) as DiagnosticsData;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading diagnostics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/diagnostics", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load diagnostics.");
        const json = (await res.json()) as DiagnosticsData;
        if (active) {
          setData(json);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Error loading diagnostics.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const tokenPercent = data
    ? Math.min(100, Math.round((data.ai.usedToday / Math.max(1, data.ai.limit)) * 100))
    : 0;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#18181B]">
            SAMIRA Self-Diagnostics
          </h1>
          <p className="text-sm text-[#434655]">
            Live database health, AI provider routing, token quota, and security logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full bg-white/85 border border-[#C3C5D8] px-4 py-2 text-xs font-semibold text-[#A04E32] shadow-xs hover:bg-white transition disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </header>

      {error && (
        <div className="rounded-[18px] bg-[#FFECEC] border border-[#BC0B3B]/30 p-4 text-sm text-[#BC0B3B]">
          {error}
        </div>
      )}

      {data && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <article className="bg-[#E6FBF6]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-xs space-y-1.5">
              <div className="flex items-center gap-2 text-[#006B5F]">
                <Database className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Database
                </span>
              </div>
              <p className="text-xl font-bold text-[#18181B]">
                {data.database.healthy ? "Connected" : "Unreachable"}
              </p>
              <p className="text-xs text-[#434655] tabular-nums">
                Latency: {data.database.latencyMs} ms
              </p>
            </article>

            <article className="bg-[#EFF0FF]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-xs space-y-1.5">
              <div className="flex items-center gap-2 text-[#A04E32]">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Primary AI
                </span>
              </div>
              <p className="text-xl font-bold text-[#18181B] capitalize">
                {data.ai.defaultProvider}
              </p>
              <p className="text-xs text-[#434655]">
                Active: {data.ai.providers.join(", ") || "None"}
              </p>
            </article>

            <article className="bg-[#ECEAE5]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-xs space-y-1.5">
              <div className="flex items-center gap-2 text-[#A04E32]">
                <Activity className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Daily Token Budget
                </span>
              </div>
              <p className="text-xl font-bold text-[#18181B] tabular-nums">
                {tokenPercent}% used
              </p>
              <p className="text-xs text-[#434655] tabular-nums">
                {data.ai.usedToday.toLocaleString()} / {data.ai.limit.toLocaleString()}
              </p>
            </article>

            <article className="bg-[#FFECEC]/90 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-xs space-y-1.5">
              <div className="flex items-center gap-2 text-[#BC0B3B]">
                <ShieldAlert className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Security (24h)
                </span>
              </div>
              <p className="text-xl font-bold text-[#18181B] tabular-nums">
                {data.security24h.deniedCount} denied
              </p>
              <p className="text-xs text-[#434655] tabular-nums">
                {data.security24h.errorCount} system error(s)
              </p>
            </article>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white/75 backdrop-blur-xl border border-white rounded-[22px] p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#A04E32]" />
                <h2 className="text-base font-semibold text-[#18181B]">
                  Recent Agent Executions
                </h2>
              </div>
              {data.recentAgents.length === 0 ? (
                <p className="text-xs text-[#434655]">No agent runs recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {data.recentAgents.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl bg-white/90 border border-[#C3C5D8]/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#18181B] truncate">
                          {a.agentName}
                        </p>
                        <p className="text-[#434655] truncate">
                          {a.intent} • {a.workspaceType}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#EFF0FF] text-[#A04E32] font-medium">
                          {a.status}
                        </span>
                        <p className="text-[11px] text-[#434655] mt-0.5 tabular-nums">
                          {a.durationMs} ms
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white/75 backdrop-blur-xl border border-white rounded-[22px] p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#7A5610]" />
                <h2 className="text-base font-semibold text-[#18181B]">
                  Recent Audit Trail
                </h2>
              </div>
              {data.recentAudits.length === 0 ? (
                <p className="text-xs text-[#434655]">No audit entries yet.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {data.recentAudits.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl bg-white/90 border border-[#C3C5D8]/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#18181B] truncate">
                          {log.action}
                        </p>
                        <p className="text-[#434655] truncate">
                          {log.resource ?? "system"}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium shrink-0 ${
                          log.status === "success"
                            ? "bg-[#E6FBF6] text-[#006B5F]"
                            : "bg-[#FFECEC] text-[#BC0B3B]"
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
