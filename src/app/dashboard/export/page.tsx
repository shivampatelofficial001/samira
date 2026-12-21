"use client";

import { useEffect, useState } from "react";
import { Archive, Brain, CheckCircle2, MessageSquare, ShieldCheck, Share } from "lucide-react";

type ExportFormat = "JSON" | "Markdown" | "CSV";

export default function ExportCenterPage() {
  const [format, setFormat] = useState<ExportFormat>("JSON");
  const [scopes, setScopes] = useState<Array<"conversations" | "memories" | "tasks" | "projects" | "knowledge">>([
    "conversations",
    "memories",
  ]);
  const [counts, setCounts] = useState({ conversations: 0, memories: 0, tasks: 0 });
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/export")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.counts) {
          setCounts(data.counts);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function toggleScope(scope: "conversations" | "memories" | "tasks" | "projects" | "knowledge") {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  async function handleExport() {
    if (scopes.length === 0 || exporting) return;
    setExporting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, scopes }),
      });
      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = format === "JSON" ? "json" : format === "Markdown" ? "md" : "csv";
      a.download = `samira-export.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMsg(`${format} package downloaded and logged.`);
    } catch {
      setStatusMsg("Unable to prepare export.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 max-w-xl">
      <section className="flex flex-col gap-1">
        <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.25px] text-[#18181B]">
          Export &amp; Download Center
        </h1>
        <p className="text-sm text-[#434655]">
          Package your workspace memory, conversations, and tasks.
        </p>
      </section>

      <section className="bg-white/70 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_12px_32px_-8px_rgba(47,107,255,0.10)] flex flex-col gap-4">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EFF0FF] text-[#A04E32]">
              <Share className="h-4 w-4 stroke-[1.75]" />
            </span>
            <h2 className="text-[18px] font-semibold text-[#18181B]">
              New Export
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFEFD4] border border-[#A04E32]/50 text-[#7A5610] text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Encrypted</span>
          </span>
        </header>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#434655]">Format</span>
          <div className="flex flex-wrap gap-2">
            {(["JSON", "Markdown", "CSV"] as const).map((fmt) => {
              const selected = format === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium border transition ${
                    selected
                      ? "bg-[#EFF0FF] border-[#A04E32] text-[#A04E32]"
                      : "bg-white/85 border-[#C3C5D8] text-[#18181B] hover:bg-[#EFF0FF]"
                  }`}
                >
                  {fmt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[#434655]">
            Include in package
          </span>

          <label className="flex items-center justify-between gap-2 p-3 rounded-[16px] bg-[#EFF0FF]/65 border border-white cursor-pointer">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={scopes.includes("conversations")}
                onChange={() => toggleScope("conversations")}
                className="rounded border-[#C3C5D8] text-[#A04E32]"
              />
              <div>
                <p className="text-sm font-semibold text-[#18181B]">
                  Conversations
                </p>
                <p className="text-xs text-[#434655] tabular-nums">
                  {counts.conversations} threads
                </p>
              </div>
            </div>
            <MessageSquare className="h-4 w-4 text-[#A04E32]" />
          </label>

          <label className="flex items-center justify-between gap-2 p-3 rounded-[16px] bg-[#ECEAE5]/65 border border-white cursor-pointer">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={scopes.includes("memories")}
                onChange={() => toggleScope("memories")}
                className="rounded border-[#C3C5D8] text-[#A04E32]"
              />
              <div>
                <p className="text-sm font-semibold text-[#18181B]">
                  Memory Center
                </p>
                <p className="text-xs text-[#434655] tabular-nums">
                  {counts.memories} entries
                </p>
              </div>
            </div>
            <Brain className="h-4 w-4 text-[#A04E32]" />
          </label>

          <label className="flex items-center justify-between gap-2 p-3 rounded-[16px] bg-[#E6FBF6]/65 border border-white cursor-pointer">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={scopes.includes("tasks")}
                onChange={() => toggleScope("tasks")}
                className="rounded border-[#C3C5D8] text-[#A04E32]"
              />
              <div>
                <p className="text-sm font-semibold text-[#18181B]">
                  Tasks &amp; Reminders
                </p>
                <p className="text-xs text-[#434655] tabular-nums">
                  {counts.tasks} items
                </p>
              </div>
            </div>
            <CheckCircle2 className="h-4 w-4 text-[#006B5F]" />
          </label>
        </div>

        {statusMsg && (
          <p className="text-xs font-medium text-[#006B5F]">{statusMsg}</p>
        )}

        <button
          type="button"
          disabled={exporting || scopes.length === 0}
          onClick={handleExport}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#A04E32] text-white text-sm font-medium shadow-md hover:bg-[#A04E32] disabled:opacity-50 transition"
        >
          <Archive className="h-4 w-4" />
          <span>{exporting ? "Preparing archive..." : "Prepare Export"}</span>
        </button>
      </section>
    </div>
  );
}
