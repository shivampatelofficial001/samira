"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  MessageSquare,
  User,
  Briefcase,
  Bell,
  Settings,
  LogOut,
  ShieldCheck,
  Brain,
  Cpu,
  BookOpen,
  Workflow,
} from "lucide-react";
import { SamiraLogo } from "./SamiraLogo";
import { CommandPalette } from "./CommandPalette";

interface AppShellProps {
  userName: string;
  userEmail: string;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

const navGroups = [
  {
    title: "Core",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutGrid },
      { href: "/dashboard/chat", label: "Samira AI", icon: MessageSquare },
      { href: "/dashboard/memory", label: "Memory", icon: Brain },
      { href: "/dashboard/agents", label: "Agent Mesh", icon: Cpu },
    ],
  },
  {
    title: "Workspaces",
    items: [
      { href: "/dashboard/personal", label: "Personal", icon: User },
      { href: "/dashboard/business", label: "Alphabet Infosystems", icon: Briefcase },
      { href: "/dashboard/knowledge", label: "Knowledge Center", icon: BookOpen },
    ],
  },
  {
    title: "Control",
    items: [
      { href: "/dashboard/workflows", label: "Workflows", icon: Workflow },
      { href: "/dashboard/notifications", label: "Action Guardian", icon: Bell },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];

const mobileDockItems = [
  { href: "/dashboard", label: "Home", icon: LayoutGrid },
  { href: "/dashboard/chat", label: "Samira", icon: MessageSquare },
  { href: "/dashboard/personal", label: "Personal", icon: User },
  { href: "/dashboard/business", label: "Business", icon: Briefcase },
  { href: "/dashboard/notifications", label: "Guardian", icon: Bell },
];

export function AppShell({
  userName,
  userEmail,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-[#0A1F44] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[#CCE9FF]/80 bg-white/95 backdrop-blur-xl">
        <div className="px-4 py-4 border-b border-[#CCE9FF]/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <SamiraLogo size={32} />
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold tracking-tight text-[#0A1F44] leading-none">
                  Samira OS
                </p>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] text-[#0D3E7C]/70 mt-1">
                Alphabet Infosystems
              </p>
            </div>
          </div>
          <CommandPalette />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#0D3E7C]/50">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                      active
                        ? "bg-[#1579E6] text-white shadow-[0_2px_8px_rgba(21,121,230,0.28)]"
                        : "text-[#0D3E7C]/80 hover:bg-[#EEF6FF] hover:text-[#0A1F44]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-[#CCE9FF]/50 space-y-2.5">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#EEF6FF] border border-[#CCE9FF] px-3 py-2">
            <div className="h-7 w-7 rounded-lg bg-white border border-[#99D3FF] flex items-center justify-center shrink-0">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1579E6]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0A1F44] truncate">
                {userName}
              </p>
              <p className="text-[11px] text-[#0D3E7C]/70 truncate">
                {userEmail}
              </p>
            </div>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#CCE9FF] bg-white px-3 py-2 text-xs font-medium text-[#0D3E7C] hover:bg-[#EEF6FF] transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-[#CCE9FF]/80 px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <SamiraLogo size={30} />
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold tracking-tight text-[#0A1F44] leading-none">
                Samira OS
              </p>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </div>
            <p className="text-[11px] text-[#0D3E7C]/70 mt-0.5 truncate max-w-[125px]">
              {userName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <CommandPalette />
          <Link
            href="/dashboard/settings"
            aria-label="Settings"
            className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-[#CCE9FF] bg-white text-[#0D3E7C]"
          >
            <Settings className="h-3.5 w-3.5" />
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-[#CCE9FF] bg-white text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5">{children}</div>
      </div>

      {/* Mobile Floating Bottom Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-20 bg-white/95 backdrop-blur-xl border border-[#CCE9FF] rounded-2xl shadow-[0_10px_30px_rgba(10,31,68,0.12)] px-1.5 py-1.5 flex items-center justify-around">
        {mobileDockItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-medium transition-all ${
                active
                  ? "bg-[#1579E6] text-white shadow-[0_2px_8px_rgba(21,121,230,0.3)]"
                  : "text-[#0D3E7C]/70 hover:text-[#0A1F44]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
