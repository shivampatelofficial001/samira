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
  Sparkles,
  Brain,
  Cpu,
} from "lucide-react";

interface AppShellProps {
  userName: string;
  userEmail: string;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/dashboard/chat", label: "Samira", icon: MessageSquare },
  { href: "/dashboard/memory", label: "Memory", icon: Brain },
  { href: "/dashboard/agents", label: "Agents", icon: Cpu },
  { href: "/dashboard/personal", label: "Personal", icon: User },
  { href: "/dashboard/business", label: "Business", icon: Briefcase },
  { href: "/dashboard/notifications", label: "Alerts", icon: Bell },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  userName,
  userEmail,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-neutral-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-neutral-200/80 bg-white/90 backdrop-blur-xl">
        <div className="px-5 py-5 border-b border-neutral-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-neutral-950 text-white flex items-center justify-center shadow-sm">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-[-0.01em] leading-none">
                  Samira
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Alphabet Infosystems
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            Command Center
          </p>
          {navItems.map((item) => {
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
                    ? "bg-neutral-950 text-white shadow-sm"
                    : "text-neutral-600 hover:bg-neutral-100/80 hover:text-neutral-950"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-100 space-y-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-neutral-50/90 border border-neutral-200/70 px-3 py-2.5">
            <div className="h-7 w-7 rounded-lg bg-emerald-50 border border-emerald-200/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-900 truncate">
                {userName}
              </p>
              <p className="text-[11px] text-neutral-500 truncate">
                {userEmail}
              </p>
            </div>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-neutral-200/90 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 bg-white/85 backdrop-blur-xl border-b border-neutral-200/70 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-neutral-950 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold tracking-tight leading-none">
                Samira
              </p>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </div>
            <p className="text-[11px] text-neutral-500 mt-0.5">{userName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/agents"
            aria-label="Agents"
            className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-neutral-200/80 bg-white text-neutral-600 hover:text-neutral-950"
          >
            <Cpu className="h-4 w-4" />
          </Link>
          <Link
            href="/dashboard/memory"
            aria-label="Memory"
            className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-neutral-200/80 bg-white text-neutral-600 hover:text-neutral-950"
          >
            <Brain className="h-4 w-4" />
          </Link>
          <Link
            href="/dashboard/settings"
            aria-label="Settings"
            className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-neutral-200/80 bg-white text-neutral-600 hover:text-neutral-950"
          >
            <Settings className="h-4 w-4" />
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200/80 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">{children}</div>
      </div>

      {/* Mobile Bottom Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-20 bg-white/90 backdrop-blur-xl border border-neutral-200/80 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] px-1.5 py-1.5 flex items-center justify-around">
        {navItems.slice(0, 5).map((item) => {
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
                  ? "bg-neutral-950 text-white shadow-sm"
                  : "text-neutral-500 hover:text-neutral-900"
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
