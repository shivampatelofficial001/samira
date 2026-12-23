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
  ChevronDown,
  Clock,
  Cpu,
  Download,
  History,
  Home,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Search,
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
  userRole?: string;
  pendingAlertsCount?: number;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

const primaryNav = [
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/dashboard/chat", label: "Intelligence", icon: MessageSquare },
  { href: "/dashboard/personal", label: "Personal", icon: User },
  { href: "/dashboard/business", label: "Business", icon: Briefcase },
  { href: "/dashboard/memory", label: "Memory", icon: Brain },
];

const allNavItems = [
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/dashboard/chat", label: "Intelligence", icon: MessageSquare },
  { href: "/dashboard/personal", label: "Personal Tasks", icon: User },
  { href: "/dashboard/business", label: "Alphabet Infosystems", icon: Briefcase, ownerOnly: true },
  { href: "/dashboard/memory", label: "Memory", icon: Brain },
  { href: "/dashboard/knowledge", label: "Research & Knowledge", icon: BookOpen },
  { href: "/dashboard/agents", label: "Agents", icon: Cpu, ownerOnly: true },
  { href: "/dashboard/workflows", label: "Workflows", icon: Workflow, ownerOnly: true },
  { href: "/dashboard/notifications", label: "Action Guardian", icon: Bell },
  { href: "/dashboard/activity", label: "Activity Log", icon: Clock, ownerOnly: true },
  { href: "/dashboard/diagnostics", label: "System Health", icon: Activity },
  { href: "/dashboard/export", label: "Files & Export", icon: Download },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
  { href: "/dashboard/history", label: "Chat History", icon: History },
];

export function AppShell({
  userName,
  userEmail,
  userRole = "user",
  pendingAlertsCount = 0,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const isOwner = userRole === "owner";
  const visiblePrimaryNav = isOwner
    ? primaryNav
    : primaryNav.filter((item) => !["/dashboard/business","/dashboard/agents","/dashboard/workflows","/dashboard/notifications","/dashboard/activity","/dashboard/diagnostics"].includes(item.href));
  const visibleAllNavItems = isOwner
    ? allNavItems
    : allNavItems.filter((item) => !["/dashboard/business","/dashboard/agents","/dashboard/workflows","/dashboard/notifications","/dashboard/activity","/dashboard/diagnostics"].includes(item.href));
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  const openSearchPalette = () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })
    );
  };

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#F3F2EF] text-[#18181B] flex flex-col">
      <CommandPalette />

      {/* Desktop & Tablet Architectural Header */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FAF9F7] border-b border-[#D6D3CD]">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/dashboard" className="inline-flex items-center shrink-0">
            <SamiraLogo />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center h-full gap-1"
          >
            {visiblePrimaryNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative inline-flex items-center gap-1.5 h-full px-3 text-[13px] font-medium transition-colors ${
                    active
                      ? "text-[#18181B]"
                      : "text-[#6B6963] hover:text-[#18181B]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 stroke-[1.8]" />
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-2 h-[2px] bg-[#A04E32]"
                    />
                  )}
                </Link>
              );
            })}

            <div className="relative flex items-center h-full">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors ${
                  toolsOpen
                    ? "bg-[#ECEAE5] text-[#18181B]"
                    : "text-[#6B6963] hover:text-[#18181B] hover:bg-[#ECEAE5]/70"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 stroke-[1.8]" />
                <span>Tools</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {toolsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setToolsOpen(false)}
                  />
                  <div className="absolute right-0 top-12 w-64 rounded-lg bg-[#FFFFFF] border border-[#8E8A81] shadow-[var(--shadow-popover)] p-1.5 z-40">
                    <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B6963]">
                      System Modules
                    </div>
                    <div className="grid gap-0.5">
                      {visibleAllNavItems.slice(5).map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setToolsOpen(false)}
                            className={`flex items-center justify-between px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
                              active
                                ? "bg-[#F5ECE8] text-[#884028]"
                                : "text-[#4A4945] hover:bg-[#ECEAE5] hover:text-[#18181B]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5">
                              <Icon className="w-4 h-4 stroke-[1.7]" />
                              {item.label}
                            </span>
                            {item.href === "/dashboard/notifications" &&
                              pendingAlertsCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-[#F8F2E4] border border-[#E3D2AC] text-[#7A5610] text-[11px] font-semibold tabular-nums">
                                  {pendingAlertsCount}
                                </span>
                              )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openSearchPalette}
              aria-label="Search commands"
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#ECEAE5] border border-[#D6D3CD] text-[#4A4945] hover:border-[#BDB9B0] hover:text-[#18181B] text-xs font-medium transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden lg:inline font-mono text-[11px] text-[#6B6963]">
                Ctrl+K
              </span>
            </button>

            <Link
              href="/dashboard/notifications"
              aria-label="Action Guardian notifications"
              className="relative inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#FAF9F7] border border-[#D6D3CD] text-[#4A4945] hover:border-[#BDB9B0] hover:text-[#18181B] transition-colors"
            >
              <Bell className="w-4 h-4 stroke-[1.7]" />
              {pendingAlertsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded bg-[#A04E32] text-[#FFFFFF] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {pendingAlertsCount}
                </span>
              )}
            </Link>

            <form action={signOutAction}>
              <button
                type="submit"
                title={`Sign out (${userName})`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAF9F7] border border-[#D6D3CD] text-[#4A4945] hover:text-[#9E2A2B] hover:border-[#E4C3C3] hover:bg-[#F9ECEC] text-xs font-medium transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile Compact Header (< md) */}
      <header className="md:hidden sticky top-0 z-30 px-4 py-2.5 bg-[#FAF9F7] border-b border-[#D6D3CD] flex items-center justify-between gap-2">
        <Link href="/dashboard" className="inline-flex items-center">
          <SamiraLogo />
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openSearchPalette}
            aria-label="Search"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#ECEAE5] border border-[#D6D3CD] text-[#4A4945]"
          >
            <Search className="w-4 h-4" />
          </button>

          <Link
            href="/dashboard/notifications"
            aria-label="Action Guardian"
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#ECEAE5] border border-[#D6D3CD] text-[#18181B]"
          >
            <Bell className="w-4 h-4" />
            {pendingAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded bg-[#A04E32] text-[#FFFFFF] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {pendingAlertsCount}
              </span>
            )}
          </Link>

          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#ECEAE5] border border-[#D6D3CD] text-[#4A4945]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-5 pb-24 md:pb-8">
        {children}
      </main>

      {/* Mobile 4-Tab Bottom Navigation (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF9F7] border-t border-[#D6D3CD] px-2 py-1.5 flex items-center justify-around"
      >
        <Link
          href="/dashboard"
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
            isActive("/dashboard")
              ? "bg-[#F5ECE8] text-[#884028]"
              : "text-[#6B6963]"
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Overview</span>
        </Link>

        <Link
          href="/dashboard/chat"
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
            isActive("/dashboard/chat")
              ? "bg-[#F5ECE8] text-[#884028]"
              : "text-[#6B6963]"
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Intelligence</span>
        </Link>

        <Link
          href={isOwner ? "/dashboard/business" : "/dashboard/personal"}
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
            isActive("/dashboard/business") || isActive("/dashboard/personal")
              ? "bg-[#F5ECE8] text-[#884028]"
              : "text-[#6B6963]"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Tasks</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
            mobileMenuOpen ? "bg-[#F5ECE8] text-[#884028]" : "text-[#6B6963]"
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Full Route Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-[#18181B]/45">
          <div className="bg-[#FFFFFF] rounded-t-xl border-t border-[#8E8A81] shadow-[var(--shadow-popover)] p-4 max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E4E1DB]">
              <div>
                <p className="text-sm font-semibold text-[#18181B]">{userName}</p>
                <p className="text-xs text-[#6B6963]">{userEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-md bg-[#ECEAE5] border border-[#D6D3CD] flex items-center justify-center text-[#18181B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {visibleAllNavItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md border text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-[#F5ECE8] border-[#DFC5BB] text-[#884028]"
                        : "bg-[#FAF9F7] border-[#D6D3CD] text-[#18181B]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
