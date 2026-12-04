import { Briefcase, Layers } from "lucide-react";
import { WorkspaceTaskBoard } from "@/components/tasks/WorkspaceTaskBoard";

const serviceAreas = [
  "Website Development",
  "ERP Systems",
  "SaaS Products",
  "AI Automation",
  "Business Software Solutions",
];

export default function BusinessWorkspacePage() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          <Briefcase className="h-3.5 w-3.5" /> Business Workspace
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 mt-1">
          Alphabet Infosystems
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Dedicated command center for engineering, client projects, and software
          operations.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="h-4 w-4 text-neutral-700" />
          <h2 className="text-sm font-semibold">Core Service Lines</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {serviceAreas.map((service) => (
            <span
              key={service}
              className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-700"
            >
              {service}
            </span>
          ))}
        </div>
      </div>

      <WorkspaceTaskBoard workspaceType="business" />
    </div>
  );
}
