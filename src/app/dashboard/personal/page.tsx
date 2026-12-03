import { User, CheckSquare, FileText } from "lucide-react";

export default function PersonalWorkspacePage() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          <User className="h-3.5 w-3.5" /> Personal Workspace
        </span>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">
          Personal Productivity
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Private tasks, reminders, daily focus, and personal memory isolated from
          business operations.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm">
          <CheckSquare className="h-5 w-5 text-neutral-700" />
          <h2 className="text-sm font-semibold mt-3">Personal Tasks</h2>
          <p className="text-xs text-neutral-500 mt-1">
            No personal tasks yet. Task creation and reminders will be activated in
            Phase 07.
          </p>
        </div>

        <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm">
          <FileText className="h-5 w-5 text-neutral-700" />
          <h2 className="text-sm font-semibold mt-3">Personal Knowledge Notes</h2>
          <p className="text-xs text-neutral-500 mt-1">
            Semantic memory and private notes will be connected in Phase 05.
          </p>
        </div>
      </div>
    </div>
  );
}
