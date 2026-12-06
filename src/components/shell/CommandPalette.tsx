"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Brain,
  Briefcase,
  Cpu,
  Download,
  History,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  User,
  Workflow,
  X,
} from "lucide-react";

const COMMANDS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, group: "Core" },
  { label: "SAMIRA Chat", href: "/dashboard/chat", icon: MessageSquare, group: "Core" },
  { label: "Personal Workspace", href: "/dashboard/personal", icon: User, group: "Core" },
  { label: "Business Workspace", href: "/dashboard/business", icon: Briefcase, group: "Core" },
  { label: "Memory Center", href: "/dashboard/memory", icon: Brain, group: "Intelligence" },
  { label: "Knowledge Center", href: "/dashboard/knowledge", icon: BookOpen, group: "Intelligence" },
  { label: "Agent Mesh", href: "/dashboard/agents", icon: Cpu, group: "Intelligence" },
  { label: "Workflow Studio", href: "/dashboard/workflows", icon: Workflow, group: "Operations" },
  { label: "Action Guardian", href: "/dashboard/notifications", icon: ShieldCheck, group: "Operations" },
  { label: "Activity Center", href: "/dashboard/activity", icon: History, group: "Operations" },
  { label: "Diagnostics", href: "/dashboard/diagnostics", icon: Activity, group: "System" },
  { label: "Data & Privacy", href: "/dashboard/export", icon: Download, group: "System" },
  { label: "Settings & Integrations", href: "/dashboard/settings", icon: Settings, group: "System" },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = COMMANDS.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()) ||
    item.group.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full md:w-auto inline-flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] hover:border-[#0051DF]/50 px-2.5 py-1.5 text-xs text-[#475569] transition"
      >
        <span className="inline-flex items-center gap-1.5">
          <Search className="h-3.5 w-3.5 text-[#0051DF]" />
          <span className="hidden md:inline">Quick jump</span>
        </span>
        <kbd className="hidden md:inline rounded bg-white border border-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-mono text-[#64748B]">
          Ctrl K
        </kbd>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 bg-[#0B1C30]/40 backdrop-blur-xs flex items-start justify-center pt-16 px-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFD]">
              <Search className="h-4 w-4 text-[#0051DF] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace, memory, or tool..."
                className="flex-1 bg-transparent text-sm text-[#0B1C30] outline-none placeholder:text-[#94A3B8]"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[#64748B] hover:text-[#0B1C30]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#64748B]">
                  No matching destinations.
                </p>
              ) : (
                filtered.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                        router.push(item.href);
                      }}
                      className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0B1C30] hover:bg-[#EFF4FF] hover:text-[#0051DF] transition"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#64748B]" />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-[10px] text-[#94A3B8]">
                        {item.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
