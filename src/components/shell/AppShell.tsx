"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  Brain,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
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
  children: ReactNode;
  signOutAction: () => Promise<void>;
}

const NAV_GROUPS = [
  {
    label: "Core",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/chat", label: "SAMIRA Chat", icon: MessageSquare },
      { href: "/dashboard/personal", label: "Personal Workspace", icon: User },
      { href: "/dashboard/business", label: "Business Workspace", icon: Briefcase },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/dashboard/memory", label: "Memory Center", icon: Brain },
      { href: "/dashboard/knowledge", label: "Knowledge Center", icon: BookOpen },
      { href: "/dashboard/agents", label: "Agent Mesh", icon: Cpu },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/workflows", label: "Workflow Studio", icon: Workflow },
      { href: "/dashboard/notifications", label: "Action Guardian", icon: ShieldCheck },
      { href: "/dashboard/activity", label: "Activity Center", icon: History },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/dashboard/diagnostics", label: "Diagnostics", icon: Activity },
      { href: "/dashboard/export", label: "Data & Privacy", icon: Download },
      { href: "/dashboard/settings", label: "Settings & Integrations", icon: Settings },
    ],
  },
];

const MOBILE_TABS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/chat", label: "Chat", icon: MessageSquare },
  { href: "/dashboard/memory", label: "Memory", icon: Brain },
];

export function AppShell({
  userName,
  userEmail,
  pendingAlertsCount = 0,
  children,
  signOutAction,
}: AppShellProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    const saved = window.localStorage.getItem("samira_sidebar_collapsed") === "1";
    if (saved) {
      Promise.resolve().then(() => {
        if (active) setCollapsed(true);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("samira_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isRouteActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  const isMoreActive =
    pathname.startsWith("/dashboard/personal") ||
    pathname.startsWith("/dashboard/business") ||
    pathname.startsWith("/dashboard/knowledge") ||
    pathname.startsWith("/dashboard/agents") ||
    pathname.startsWith("/dashboard/workflows") ||
    pathname.startsWith("/dashboard/notifications") ||
    pathname.startsWith("/dashboard/activity") ||
    pathname.startsWith("/dashboard/diagnostics") ||
    pathname.startsWith("/dashboard/export") ||
    pathname.startsWith("/dashboard/settings");

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F8FAFD] text-[#0B1C30]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E2E8F0] transition-all duration-200 z-30 ${
          collapsed ? "md:w-[76px]" : "md:w-[256px]"
        }`}
      >
        <div
          className={`h-16 px-4 border-b border-[#E2E8F0] flex items-center ${
            collapsed ? "justify-center" : "justify-between"
          } gap-2`}
        >
          <Link href="/dashboard" className="flex items-center min-w-0">
            <SamiraLogo
              compact={collapsed}
              className={collapsed ? "h-8 w-8" : "h-8 w-auto"}
            />
          </Link>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-7 w-7 rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] hover:bg-[#EFF4FF] text-[#475569] hover:text-[#0051DF] flex items-center justify-center transition shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {!collapsed ? (
          <div className="px-3 pt-3 pb-1">
            <CommandPalette />
          </div>
        ) : null}

        <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed ? (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
                  {group.label}
                </p>
              ) : null}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  const isGuardian = item.href === "/dashboard/notifications";
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={`relative flex items-center ${
                        collapsed ? "justify-center px-2" : "justify-between px-2.5"
                      } py-2 rounded-lg text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-[#EFF4FF] text-[#0051DF]"
                          : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0B1C30]"
                      }`}
                    >
                      {active ? (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#C9A24B]" />
                      ) : null}
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-[#0051DF]" : "text-[#64748B]"
                          }`}
                        />
                        {!collapsed ? (
                          <span className="truncate">{item.label}</span>
                        ) : null}
                      </span>
                      {!collapsed && isGuardian && pendingAlertsCount > 0 ? (
                        <span className="rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-[#8A691E] px-1.5 py-0.5 text-[10px] font-semibold">
                          {pendingAlertsCount}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E2E8F0] space-y-2.5 bg-[#F8FAFD]/60">
          {!collapsed ? (
            <div className="px-2">
              <p className="text-xs font-semibold text-[#0B1C30] truncate">
                {userName}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">{userEmail}</p>
            </div>
          ) : null}
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              className={`w-full flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] hover:text-[#B91C1C] px-3 py-2 text-xs font-medium text-[#475569] transition ${
                collapsed ? "px-0" : ""
              }`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Sticky Top Bar (Android Optimized) */}
      <header className="md:hidden sticky top-0 z-20 h-14 px-4 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <Link href="/dashboard" className="flex items-center min-w-0">
          <SamiraLogo className="h-7 w-auto" />
        </Link>
        <div className="flex items-center gap-2">
          <CommandPalette />
          <Link
            href="/dashboard/notifications"
            aria-label="Action Guardian"
            className="relative h-9 w-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] flex items-center justify-center text-[#0B1C30] hover:border-[#0051DF]"
          >
            <Bell className="h-4 w-4" />
            {pendingAlertsCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C9A24B] text-white text-[9px] font-bold flex items-center justify-center">
                {pendingAlertsCount > 9 ? "9+" : pendingAlertsCount}
              </span>
            ) : null}
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="h-9 w-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] flex items-center justify-center text-[#475569] hover:text-[#B91C1C]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 min-w-0 pb-24 md:pb-12 transition-all duration-200 ${
          collapsed ? "md:pl-[76px]" : "md:pl-[256px]"
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </div>
      </main>

      {/* Mobile Full Navigation Drawer */}
      {moreOpen ? (
        <div
          className="md:hidden fixed inset-0 z-40 bg-[#0B1C30]/40 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] overflow-y-auto rounded-t-2xl bg-white border-t border-[#E2E8F0] p-5 pb-8 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C9A24B]">
                  SAMIRA OS
                </p>
                <p className="text-sm font-semibold text-[#0B1C30]">
                  {userName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close navigation menu"
                className="h-9 w-9 rounded-lg bg-[#F1F5F9] flex items-center justify-center text-[#0B1C30]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
                  {group.label}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isRouteActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                          active
                            ? "border-[#0051DF]/40 bg-[#EFF4FF] text-[#0051DF]"
                            : "border-[#E2E8F0] bg-[#F8FAFD] text-[#0B1C30]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] px-2 py-1.5 flex items-center justify-around">
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                active ? "text-[#0051DF] bg-[#EFF4FF]" : "text-[#475569]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
            moreOpen || isMoreActive
              ? "text-[#0051DF] bg-[#EFF4FF]"
              : "text-[#475569]"
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
