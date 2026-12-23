"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  History,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react";

interface ConversationItem {
  id: string;
  workspaceType: "personal" | "business";
  language: string;
  title: string;
  updatedAt: string;
}

type GroupLabel = "Today" | "Yesterday" | "Last 7 Days" | "Older";

function getGroupLabel(dateStr: string): GroupLabel {
  const date = new Date(dateStr);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 7 * 24 * 60 * 60 * 1000;
  const ts = date.getTime();
  if (ts >= startOfToday) return "Today";
  if (ts >= startOfYesterday) return "Yesterday";
  if (ts >= startOfWeek) return "Last 7 Days";
  return "Older";
}

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChatHistoryPage() {
  const [items, setItems] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [workspaceFilter, setWorkspaceFilter] = useState<"all" | "personal" | "business">("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/conversations");
        if (!res.ok) throw new Error("Failed to load conversation history.");
        const data = await res.json();
        if (active) setItems(Array.isArray(data.conversations) ? data.conversations : []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load history.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((c) => c.id !== id));
      } else {
        setError("Could not delete conversation.");
      }
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (workspaceFilter !== "all" && item.workspaceType !== workspaceFilter) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, query, workspaceFilter]);

  const grouped = useMemo(() => {
    const order: GroupLabel[] = ["Today", "Yesterday", "Last 7 Days", "Older"];
    const map = new Map<GroupLabel, ConversationItem[]>();
    for (const label of order) map.set(label, []);
    for (const item of filtered) {
      map.get(getGroupLabel(item.updatedAt))?.push(item);
    }
    return order.map((label) => ({ label, list: map.get(label) ?? [] })).filter((g) => g.list.length > 0);
  }, [filtered]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18181B] flex items-center gap-2">
            <History className="w-5 h-5 text-[#A04E32]" />
            <span>Chat History</span>
          </h1>
          <p className="text-xs text-[#6B6963] mt-1">
            Auto-titled conversations across your Personal and Business workspaces.
          </p>
        </div>

        <Link
          href="/dashboard/chat"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#A04E32] hover:bg-[#884028] text-white text-xs font-medium transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B6963] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chat titles..."
            className="w-full rounded-md border border-[#D6D3CD] bg-[#FFFFFF] pl-9 pr-3 py-2 text-sm text-[#18181B] placeholder:text-[#6B6963] outline-none focus:border-[#A04E32]"
          />
        </div>

        <div className="inline-flex rounded-md border border-[#D6D3CD] bg-[#ECEAE5] p-1 self-start">
          {(["all", "personal", "business"] as const).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => setWorkspaceFilter(ws)}
              className={`px-3 py-1 rounded-sm text-xs font-medium capitalize transition-colors ${
                workspaceFilter === ws
                  ? "bg-[#FFFFFF] text-[#18181B] shadow-xs"
                  : "text-[#6B6963] hover:text-[#18181B]"
              }`}
            >
              {ws}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-md bg-[#F9ECEC] border border-[#E4C3C3] text-xs text-[#9E2A2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] animate-pulse" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] p-8 text-center space-y-3">
          <MessageSquare className="w-7 h-7 text-[#6B6963] mx-auto" />
          <p className="text-sm font-medium text-[#18181B]">No conversations found</p>
          <p className="text-xs text-[#6B6963]">
            Start a new chat with Samira and it will appear here with an automatic title.
          </p>
          <Link
            href="/dashboard/chat"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#18181B] hover:bg-[#A04E32] text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Start Chat</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.label} className="space-y-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6963] px-1">
                {group.label}
              </h2>
              <div className="rounded-lg border border-[#D6D3CD] bg-[#FAF9F7] divide-y divide-[#E4E1DB] overflow-hidden">
                {group.list.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FFFFFF] transition-colors"
                  >
                    <Link
                      href={`/dashboard/chat?c=${c.id}`}
                      className="flex-1 min-w-0 flex items-start gap-3"
                    >
                      <span className="mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#F5ECE8] text-[#A04E32] shrink-0">
                        {c.workspaceType === "business" ? (
                          <Briefcase className="w-3.5 h-3.5" />
                        ) : (
                          <User className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#18181B] truncate">
                          {c.title}
                        </p>
                        <p className="text-[11px] text-[#6B6963] mt-0.5 flex items-center gap-2">
                          <span className="capitalize">{c.workspaceType}</span>
                          <span>·</span>
                          <span>{c.language.toUpperCase()}</span>
                          <span>·</span>
                          <span>{formatTime(c.updatedAt)}</span>
                        </p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      disabled={deletingId === c.id}
                      onClick={() => void handleDelete(c.id)}
                      aria-label="Delete conversation"
                      className="p-2 rounded-md text-[#6B6963] hover:text-[#9E2A2B] hover:bg-[#F9ECEC] disabled:opacity-40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
