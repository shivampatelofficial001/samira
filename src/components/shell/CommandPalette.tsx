"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Brain,
  Briefcase,
  Cpu,
  LayoutGrid,
  MessageSquare,
  Search,
  Settings,
  User,
  Workflow,
  X,
} from "lucide-react";

const routes = [
  { href: "/dashboard", label: "Overview Command Center", group: "Core", icon: LayoutGrid },
  { href: "/dashboard/chat", label: "Samira AI Chat & Voice", group: "Intelligence", icon: MessageSquare },
  { href: "/dashboard/memory", label: "Memory Inspector (pgvector)", group: "Intelligence", icon: Brain },
  { href: "/dashboard/agents", label: "Agent Mesh (8 Agents)", group: "Intelligence", icon: Cpu },
  { href: "/dashboard/personal", label: "Personal Workspace", group: "Workspaces", icon: User },
  { href: "/dashboard/business", label: "Alphabet Infosystems", group: "Workspaces", icon: Briefcase },
  { href: "/dashboard/knowledge", label: "Knowledge Center", group: "Workspaces", icon: BookOpen },
  { href: "/dashboard/workflows", label: "Workflow Automation", group: "Control", icon: Workflow },
  { href: "/dashboard/notifications", label: "Action Guardian Approvals", group: "Control", icon: Bell },
  { href: "/dashboard/settings", label: "Account & Settings", group: "System", icon: Settings },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = routes.filter(
    (r) =>
      r.label.toLowerCase().includes(query.trim().toLowerCase()) ||
      r.group.toLowerCase().includes(query.trim().toLowerCase())
  );

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C3C6D7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#434655] shadow-[0_1px_2px_rgba(11,28,48,0.05)] hover:border-[#2F6BFF] transition"
      >
        <Search className="h-3.5 w-3.5 text-[#0051DF]" />
        <span className="hidden sm:inline">Menu</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1C30]/35 backdrop-blur-xs flex items-start justify-center pt-14 px-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white ring-1 ring-[#C3C6D7] shadow-[0_24px_48px_-12px_rgba(11,28,48,0.28)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#C3C6D7]/60 bg-[#F2F3FF]">
              <Search className="h-4 w-4 text-[#0051DF] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to Business, Knowledge, Workflows..."
                className="flex-1 bg-transparent text-sm text-[#0B1C30] outline-none placeholder:text-[#434655]/45"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[#434655]/60 hover:text-[#0B1C30]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filtered.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => go(item.href)}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-[#EFF0FF] transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-[#C3C6D7]/50 flex items-center justify-center text-[#0051DF]">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-medium text-[#0B1C30]">
                        {item.label}
                      </span>
                    </div>
                    <span className="text-[10px] font-medium text-[#434655]/60">
                      {item.group}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
