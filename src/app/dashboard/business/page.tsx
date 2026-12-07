import Link from "next/link";
import { BookOpen, Briefcase, Layers } from "lucide-react";
import { BusinessProjectsBoard } from "@/components/business/BusinessProjectsBoard";
import { GitHubPulseCard } from "@/components/business/GitHubPulseCard";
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <Briefcase className="h-3.5 w-3.5" /> Business Workspace
          </span>
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B1C30] mt-1">
            Alphabet Infosystems
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Dedicated command center for projects, client workflows, and
            engineering operations.
          </p>
        </div>

        <Link
          href="/dashboard/knowledge"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0EE] bg-white px-3.5 py-2 text-xs font-medium text-[#0B1C30] hover:bg-[#EAE6F5] self-start"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Knowledge Center</span>
        </Link>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-[#E4E0EE] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="h-4 w-4 text-[#4A5568]" />
          <h2 className="text-sm font-semibold">Core Service Lines</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {serviceAreas.map((service) => (
            <span
              key={service}
              className="rounded-full border border-[#E4E0EE] bg-[#F4F2F9] px-3 py-1 text-xs font-medium text-[#4A5568]"
            >
              {service}
            </span>
          ))}
        </div>
      </div>

      <BusinessProjectsBoard />
      <GitHubPulseCard />
      <WorkspaceTaskBoard workspaceType="business" />
    </div>
  );
}
