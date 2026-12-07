import { User } from "lucide-react";
import { WorkspaceTaskBoard } from "@/components/tasks/WorkspaceTaskBoard";

export default function PersonalWorkspacePage() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
          <User className="h-3.5 w-3.5" /> Personal Workspace
        </span>
        <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B1C30] mt-1">
          Personal Productivity
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Private tasks and reminders isolated from business operations.
        </p>
      </div>

      <WorkspaceTaskBoard workspaceType="personal" />
    </div>
  );
}
