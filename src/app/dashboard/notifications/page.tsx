import { Bell, ShieldAlert } from "lucide-react";

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          <Bell className="h-3.5 w-3.5" /> Alerts &amp; Approvals
        </span>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">
          Notifications &amp; Action Guardian
        </h1>
      </div>

      <div className="bg-white border border-neutral-200/80 rounded-2xl p-8 shadow-sm text-center">
        <ShieldAlert className="h-6 w-6 text-neutral-400 mx-auto" />
        <h2 className="text-sm font-semibold mt-3">All clear</h2>
        <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
          Pending approvals, deadline alerts, and proactive recommendations will
          appear here starting in Phase 07 and Phase 10.
        </p>
      </div>
    </div>
  );
}
