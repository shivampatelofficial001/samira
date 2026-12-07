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
  Home,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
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

const primaryPillNav = [
  { href: "/dashboard/chat", label: "Salon", icon: Sparkles },
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/dashboard/personal", label: "Personal", icon: User },
  { href: "/dashboard/business", label: "Business", icon: Briefcase },
  { href: "/dashboard/memory", label: "Memory", icon: Brain },
];

const allNavItems = [
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/dashboard/chat", label: "AI Salon", icon: MessageSquare },
  { href: "/dashboard/personal", label: "Personal Tasks", icon: User },
  { href: "/dashboard/business", label: "Alphabet Infosystems", icon: Briefcase },
  { href: "/dashboard/memory", label: "Memory Center", icon: Brain },
  { href: "/dashboard/knowledge", label: "Knowledge Center", icon: BookOpen },
  { href: "/dashboard/agents", label: "Agent Mesh", icon: Cpu },
  { href: "/dashboard/workflows", label: "Workflows", icon: Workflow },
  { href: "/dashboard/notifications", label: "Action Guardian", icon: Bell },
  { href: "/dashboard/activity", label: "Activity Log", icon: Clock },
  { href: "/dashboard/diagnostics", label: "Self-Diagnostics", icon: Activity },
  { href: "/dashboard/export", label: "Export Center", icon: Download },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  userName,
  userEmail,
  pendingAlertsCount = 0,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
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
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#F4F2F9] text-[#0B1C30] flex flex-col">
      <CommandPalette />

      {/* Desktop & Tablet Floating Header */}
      <header className="hidden md:block sticky top-0 z-30 px-6 pt-4 pb-2 bg-[#F4F2F9]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Floating Alabaster Logo Plinth */}
          <Link
            href="/dashboard"
            className="inline-flex items-center px-4 py-1.5 rounded-2xl bg-white border border-[#E4E0EE] shadow-[0_2px_10px_-3px_rgba(11,28,48,0.06)] hover:border-[#C9A24B]/50 transition-colors"
          >
            <SamiraLogo className="h-11 md:h-12 w-auto" />
          </Link>

          {/* Segmented Pill Navigation */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 p-1.5 rounded-full bg-white/90 border border-[#E4E0EE] shadow-[0_2px_12px_-4px_rgba(11,28,48,0.06)]"
          >
            {primaryPillNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all ${
                    active
                      ? "bg-[#EAE6F5] text-[#3B2878] shadow-xs"
                      : "text-[#4A5568] hover:text-[#0B1C30] hover:bg-[#F4F2F9]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 stroke-[1.9]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {/* Tools Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all ${
                  toolsOpen
                    ? "bg-[#0B1C30] text-white"
                    : "text-[#4A5568] hover:text-[#0B1C30] hover:bg-[#F4F2F9]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 stroke-[1.9]" />
                <span>Tools</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {toolsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setToolsOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E4E0EE] shadow-[0_16px_40px_-10px_rgba(11,28,48,0.14)] p-2 z-40">
                    <div className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                      Workspace Tools
                    </div>
                    <div className="grid gap-0.5">
                      {allNavItems.slice(5).map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setToolsOpen(false)}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                              active
                                ? "bg-[#EAE6F5] text-[#3B2878]"
                                : "text-[#334155] hover:bg-[#F4F2F9] hover:text-[#0B1C30]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5">
                              <Icon className="w-4 h-4 stroke-[1.8]" />
                              {item.label}
                            </span>
                            {item.href === "/dashboard/notifications" &&
                              pendingAlertsCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-[#FAF5E8] border border-[#C9A24B]/40 text-[#795902] text-[11px] font-semibold">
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

          {/* Right Action Pills */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openSearchPalette}
              aria-label="Search commands"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-[#E4E0EE] text-[#4A5568] hover:text-[#0B1C30] hover:border-[#C9A24B]/50 text-xs font-medium transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-[#0051DF]" />
              <span className="hidden lg:inline font-sans tabular-nums text-[11px] text-[#64748B]">
                ⌘K
              </span>
            </button>

            <Link
              href="/dashboard/notifications"
              aria-label="Action Guardian notifications"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-white border border-[#E4E0EE] text-[#4A5568] hover:text-[#0B1C30] hover:border-[#C9A24B]/50 transition-colors"
            >
              <Bell className="w-4 h-4 stroke-[1.8]" />
              {pendingAlertsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A24B] text-white text-[10px] font-bold flex items-center justify-center">
                  {pendingAlertsCount}
                </span>
              )}
            </Link>

            <form action={signOutAction}>
              <button
                type="submit"
                title={`Sign out (${userName})`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#E4E0EE] text-[#4A5568] hover:text-[#BA1A1A] hover:border-[#BA1A1A]/30 text-xs font-medium transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile Compact Header (< md) */}
      <header className="md:hidden sticky top-0 z-30 px-4 py-2.5 bg-white/90 backdrop-blur-md border-b border-[#E4E0EE] flex items-center justify-between gap-2">
        <Link href="/dashboard" className="inline-flex items-center">
          <SamiraLogo className="h-10 w-auto" />
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openSearchPalette}
            aria-label="Search"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F4F2F9] border border-[#E4E0EE] text-[#0051DF]"
          >
            <Search className="w-4 h-4" />
          </button>

          <Link
            href="/dashboard/notifications"
            aria-label="Action Guardian"
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F4F2F9] border border-[#E4E0EE] text-[#0B1C30]"
          >
            <Bell className="w-4 h-4" />
            {pendingAlertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C9A24B] text-white text-[10px] font-bold flex items-center justify-center">
                {pendingAlertsCount}
              </span>
            )}
          </Link>

          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F4F2F9] border border-[#E4E0EE] text-[#4A5568]"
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
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E4E0EE] px-2 py-1.5 flex items-center justify-around"
      >
        <Link
          href="/dashboard/chat"
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl text-[11px] font-medium transition-colors ${
            isActive("/dashboard/chat")
              ? "bg-[#EAE6F5] text-[#3B2878]"
              : "text-[#64748B]"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Salon</span>
        </Link>

        <Link
          href="/dashboard"
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl text-[11px] font-medium transition-colors ${
            isActive("/dashboard")
              ? "bg-[#EAE6F5] text-[#3B2878]"
              : "text-[#64748B]"
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Overview</span>
        </Link>

        <Link
          href="/dashboard/business"
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl text-[11px] font-medium transition-colors ${
            isActive("/dashboard/business") || isActive("/dashboard/personal")
              ? "bg-[#EAE6F5] text-[#3B2878]"
              : "text-[#64748B]"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Workspaces</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl text-[11px] font-medium transition-colors ${
            mobileMenuOpen ? "bg-[#EAE6F5] text-[#3B2878]" : "text-[#64748B]"
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile Full Route Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-[#0B1C30]/40 backdrop-blur-xs">
          <div className="bg-white rounded-t-[28px] border-t border-[#E4E0EE] p-5 max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E4E0EE]">
              <div>
                <p className="text-sm font-semibold text-[#0B1C30]">{userName}</p>
                <p className="text-xs text-[#64748B]">{userEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-full bg-[#F4F2F9] flex items-center justify-center text-[#0B1C30]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {allNavItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl border text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-[#EAE6F5] border-[#3B2878]/20 text-[#3B2878]"
                        : "bg-[#F4F2F9]/60 border-[#E4E0EE] text-[#0B1C30]"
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
