"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  Brain,
  Briefcase,
  Cpu,
  Download,
  Home,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Settings,
  User,
  Workflow,
  X,
} from "lucide-react";
import { CommandPalette } from "./CommandPalette";
import { SamiraLogo } from "./SamiraLogo";

interface AppShellProps {
  userName: string;
  userEmail: string;
  pendingAlertsCount?: number;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

const sidebarNav = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/dashboard/chat", label: "Chat", icon: MessageSquare },
  { href: "/dashboard/memory", label: "Memory", icon: Brain },
  { href: "/dashboard/personal", label: "My Tasks", icon: User },
  { href: "/dashboard/business", label: "Alphabet Infosystems", icon: Briefcase },
  { href: "/dashboard/knowledge", label: "Knowledge Center", icon: BookOpen },
  { href: "/dashboard/agents", label: "Agent Mesh", icon: Cpu },
  { href: "/dashboard/workflows", label: "Automation", icon: Workflow },
  { href: "/dashboard/notifications", label: "Action Guardian", icon: Bell },
  { href: "/dashboard/diagnostics", label: "Self-Diagnostics", icon: Activity },
  { href: "/dashboard/export", label: "Export Center", icon: Download },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const moreItems = [
  { href: "/dashboard/personal", label: "My Tasks (Personal)", icon: User, bg: "bg-[#E6FBF6]", color: "text-[#006B5F]" },
  { href: "/dashboard/business", label: "Alphabet Infosystems", icon: Briefcase, bg: "bg-[#EFF0FF]", color: "text-[#0051DF]" },
  { href: "/dashboard/knowledge", label: "Knowledge Center", icon: BookOpen, bg: "bg-[#F4EEFF]", color: "text-[#603CE2]" },
  { href: "/dashboard/agents", label: "Agent Mesh", icon: Cpu, bg: "bg-[#EFF0FF]", color: "text-[#2F6BFF]" },
  { href: "/dashboard/workflows", label: "Automation", icon: Workflow, bg: "bg-[#FFEFD4]", color: "text-[#795902]" },
  { href: "/dashboard/diagnostics", label: "Self-Diagnostics", icon: Activity, bg: "bg-[#E6FBF6]", color: "text-[#006B5F]" },
  { href: "/dashboard/export", label: "Export & Downloads", icon: Download, bg: "bg-[#FFECEC]", color: "text-[#BC0B3B]" },
  { href: "/dashboard/notifications", label: "Action Guardian", icon: Bell, bg: "bg-[#FFEFD4]", color: "text-[#795902]" },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, bg: "bg-white", color: "text-[#0B1C30]" },
];

export function AppShell({
  userName,
  userEmail,
  pendingAlertsCount = 0,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="min-h-screen text-[#0B1C30] flex flex-col md:flex-row">
      {/* Desktop Frosted Glass Sidebar (Light Only) */}
      <aside className="hidden md:flex md:w-[250px] md:flex-col md:fixed md:inset-y-0 bg-white/65 backdrop-blur-xl border-r border-white/85 shadow-[0_12px_32px_-8px_rgba(47,107,255,0.10)]">
        <div className="px-4 py-4 border-b border-white/80 flex items-center justify-between gap-2">
          <SamiraLogo className="h-9 w-auto" />
          <CommandPalette />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {sidebarNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-all ${
                  active
                    ? "bg-[#EFF0FF] text-[#0051DF] border border-[#C9A24B]/70 shadow-xs"
                    : "text-[#434655] hover:bg-white/70 hover:text-[#0B1C30]"
                }`}
              >
                <Icon className="h-4 w-4 stroke-[1.75] shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/80 space-y-2.5">
          <div className="rounded-[16px] bg-white/75 border border-white px-3 py-2.5">
            <p className="text-xs font-semibold text-[#0B1C30] truncate">
              {userName}
            </p>
            <p className="text-[11px] text-[#434655] truncate">{userEmail}</p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-full border border-[#C3C5D8] bg-white/80 px-3 py-2 text-xs font-medium text-[#0B1C30] hover:bg-white transition"
            >
              <LogOut className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Sticky Frosted Glass Top Bar */}
      <header className="md:hidden sticky top-0 z-20 px-4 pt-3 pb-2.5 backdrop-blur-xl bg-[#F8F9FF]/75 border-b border-white/80 flex items-center justify-between gap-2">
        <SamiraLogo className="h-8 w-auto" />
        <div className="flex items-center gap-2">
          <CommandPalette />
          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/85 text-[#0B1C30] border border-[#C3C5D8] shadow-xs hover:bg-white transition"
          >
            <Bell className="h-[17px] w-[17px] stroke-[1.75]" />
            {pendingAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#B91A24] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {pendingAlertsCount}
              </span>
            )}
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/85 text-[#434655] border border-[#C3C5D8] shadow-xs"
            >
              <LogOut className="h-[16px] w-[16px] stroke-[1.75]" />
            </button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 md:pl-[250px] pb-28 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-6">{children}</div>
      </div>

      {/* More Drawer (Mobile) */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-[#0B1C30]/25 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[#F8F9FF]/95 backdrop-blur-2xl border-t border-white p-5 pb-8 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0B1C30]">
                Explore Workspace
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#C3C5D8] flex items-center justify-center text-[#434655]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {moreItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`${item.bg} border border-white rounded-[16px] p-3.5 flex items-center gap-2.5 shadow-xs`}
                  >
                    <Icon className={`h-4 w-4 stroke-[1.75] shrink-0 ${item.color}`} />
                    <span className="text-xs font-semibold text-[#0B1C30] truncate">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating Frosted Glass 4-Tab Pill Bottom Bar */}
      <nav
        aria-label="Primary Navigation"
        className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[358px] z-30 bg-white/80 backdrop-blur-xl border border-white rounded-full shadow-[0_12px_32px_-8px_rgba(47,107,255,0.16)] px-2 py-2"
      >
        <ul className="grid grid-cols-4 gap-1 items-center">
          <li>
            <Link
              href="/dashboard"
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors ${
                pathname === "/dashboard"
                  ? "bg-[#EFF0FF] text-[#0051DF] border border-[#C9A24B]/60"
                  : "text-[#434655] hover:bg-[#EFF4FF]"
              }`}
            >
              <Home className="h-[19px] w-[19px] stroke-[1.75]" />
              <span className="text-[11px] font-semibold">Home</span>
            </Link>
          </li>
          <li>
            <Link
              href="/dashboard/chat"
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors ${
                pathname.startsWith("/dashboard/chat")
                  ? "bg-[#EFF0FF] text-[#0051DF] border border-[#C9A24B]/60"
                  : "text-[#434655] hover:bg-[#EFF4FF]"
              }`}
            >
              <MessageSquare className="h-[19px] w-[19px] stroke-[1.75]" />
              <span className="text-[11px] font-semibold">Chat</span>
            </Link>
          </li>
          <li>
            <Link
              href="/dashboard/memory"
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors ${
                pathname.startsWith("/dashboard/memory")
                  ? "bg-[#EFF0FF] text-[#0051DF] border border-[#C9A24B]/60"
                  : "text-[#434655] hover:bg-[#EFF4FF]"
              }`}
            >
              <Brain className="h-[19px] w-[19px] stroke-[1.75]" />
              <span className="text-[11px] font-semibold">Memory</span>
            </Link>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`w-full flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors ${
                pathname.startsWith("/dashboard/export") ||
                pathname.startsWith("/dashboard/business") ||
                pathname.startsWith("/dashboard/personal") ||
                pathname.startsWith("/dashboard/workflows") ||
                pathname.startsWith("/dashboard/diagnostics")
                  ? "bg-[#EFF0FF] text-[#0051DF] border border-[#C9A24B]/60"
                  : "text-[#434655] hover:bg-[#EFF4FF]"
              }`}
            >
              <LayoutGrid className="h-[19px] w-[19px] stroke-[1.75]" />
              <span className="text-[11px] font-semibold">More</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
