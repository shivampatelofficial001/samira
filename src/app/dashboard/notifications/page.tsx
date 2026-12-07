"use client";

import { useEffect, useState } from "react";
import { Bell, Check, ShieldAlert, X } from "lucide-react";

interface ApprovalItem {
  id: string;
  workspaceType: string;
  actionType: string;
  title: string;
  riskLevel: "low" | "medium" | "high" | "critical";
  previewPayload: Record<string, unknown>;
  approvalStatus: "pending" | "approved" | "rejected";
  executionStatus: string;
}

export default function NotificationsPage() {
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/approvals")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.approvals) {
          setApprovals(data.approvals);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleTestProposal() {
    setCreating(true);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: "business",
          actionType: "send_email_draft",
          title: "Send project status update email",
          previewPayload: {
            to: "client@example.com",
            subject: "Weekly Engineering Status",
            dryRun: true,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setApprovals((prev) => prev.some((a) => a.id === data.approval.id) ? prev : [data.approval, ...prev]);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDecide(id: string, decision: "approved" | "rejected") {
    const res = await fetch(`/api/approvals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      const data = await res.json();
      setApprovals((prev) =>
        prev.map((a) => (a.id === id ? data.approval : a))
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <Bell className="h-3.5 w-3.5" /> Action Guardian
          </span>
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B1C30] mt-0.5">
            Approvals &amp; Alerts
          </h1>
        </div>
        <button
          type="button"
          onClick={handleTestProposal}
          disabled={creating}
          className="rounded-xl border border-[#E4E0EE] bg-white px-3.5 py-2 text-xs font-medium text-[#0B1C30] hover:bg-[#EAE6F5] disabled:opacity-50"
        >
          {creating ? "Creating..." : "Simulate Guarded Action"}
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-6 text-xs text-[#64748B] border border-[#E4E0EE]">
          Loading approvals...
        </div>
      ) : approvals.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-[#E4E0EE] text-center">
          <ShieldAlert className="h-6 w-6 text-neutral-400 mx-auto" />
          <h2 className="text-sm font-semibold mt-3">No pending approvals</h2>
          <p className="text-xs text-[#64748B] mt-1 max-w-sm mx-auto">
            High-risk actions require your explicit approval here with a dry-run
            preview before execution.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {approvals.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-5 border border-[#E4E0EE] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      item.riskLevel === "critical" || item.riskLevel === "high"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {item.riskLevel} risk
                  </span>
                  <span className="text-[11px] font-sans tabular-nums text-neutral-400">
                    {item.actionType}
                  </span>
                </div>
                <span className="rounded-full bg-[#F4F2F9] px-2.5 py-0.5 text-[10px] font-medium uppercase text-[#4A5568]">
                  {item.approvalStatus} • {item.executionStatus}
                </span>
              </div>

              <h3 className="text-sm font-semibold text-[#0B1C30]">
                {item.title}
              </h3>

              <pre className="rounded-xl bg-[#F4F2F9] border border-[#E4E0EE]/70 p-3 text-[11px] font-sans tabular-nums text-[#4A5568] overflow-x-auto">
                {JSON.stringify(item.previewPayload, null, 2)}
              </pre>

              {item.approvalStatus === "pending" && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDecide(item.id, "approved")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0051DF] hover:bg-[#0044BD] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-3.5 py-2 text-xs font-medium"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Approve &amp; Execute</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecide(item.id, "rejected")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0EE] bg-white px-3.5 py-2 text-xs font-medium text-[#4A5568]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
