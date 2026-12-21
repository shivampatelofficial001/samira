"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Brain,
  Check,
  Edit3,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  StatusBadge,
  SurfaceCard,
} from "@/components/ui/LuxuryPrimitives";

interface MemoryItem {
  id: string;
  workspaceType: "personal" | "business";
  category: string;
  title: string;
  content: string;
  importance: number;
  isPinned: boolean;
  reviewStatus: "approved" | "pending_review" | "rejected";
  updatedAt: string;
}

export default function MemoryCenterPage() {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [workspace, setWorkspace] = useState<"all" | "personal" | "business">("all");
  const [reviewFilter, setReviewFilter] = useState<"all" | "approved" | "pending_review" | "pinned">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newWorkspace, setNewWorkspace] = useState<"personal" | "business">("personal");
  const [newCategory, setNewCategory] = useState("fact");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newImportance, setNewImportance] = useState(4);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const fetchMemories = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (workspace !== "all") params.set("workspace", workspace);
      if (search.trim()) params.set("q", search.trim());
      if (reviewFilter === "approved" || reviewFilter === "pending_review") {
        params.set("reviewStatus", reviewFilter);
      }
      const res = await fetch(`/api/memories?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load memories.");
      const data = (await res.json()) as { memories: MemoryItem[] };
      setItems(data.memories ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load memories.");
    } finally {
      setLoading(false);
    }
  }, [workspace, search, reviewFilter]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams();
        if (workspace !== "all") params.set("workspace", workspace);
        if (search.trim()) params.set("q", search.trim());
        if (reviewFilter === "approved" || reviewFilter === "pending_review") {
          params.set("reviewStatus", reviewFilter);
        }
        const res = await fetch(`/api/memories?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to load memories.");
        const data = (await res.json()) as { memories: MemoryItem[] };
        if (active) {
          setItems(data.memories ?? []);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load memories.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [workspace, search, reviewFilter]);

  const createMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: newWorkspace,
          category: newCategory,
          title: newTitle.trim(),
          content: newContent.trim(),
          importance: newImportance,
          reviewStatus: "approved",
        }),
      });
      if (!res.ok) throw new Error("Failed to save memory.");
      setNewTitle("");
      setNewContent("");
      setShowCreate(false);
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save memory.");
    } finally {
      setSaving(false);
    }
  };

  const patchMemory = async (
    id: string,
    payload: Partial<Pick<MemoryItem, "title" | "content" | "isPinned" | "reviewStatus">>
  ) => {
    try {
      const res = await fetch(`/api/memories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update memory.");
      setEditingId(null);
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update memory.");
    }
  };

  const deleteMemory = async (id: string) => {
    try {
      const res = await fetch(`/api/memories/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete memory.");
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete memory.");
    }
  };

  const visibleItems =
    reviewFilter === "pinned" ? items.filter((m) => m.isPinned) : items;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Memory Engine (pgvector)"
        title="Memory Center"
        description="Review, approve, pin, edit, or delete workspace-isolated memories used by SAMIRA."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#A04E32] hover:bg-[#884028] text-white px-3.5 py-2 text-xs font-medium transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Memory</span>
          </button>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      {showCreate ? (
        <SurfaceCard className="p-5">
          <form onSubmit={createMemory} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={newWorkspace}
                onChange={(e) =>
                  setNewWorkspace(e.target.value as "personal" | "business")
                }
                className="rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B]"
              >
                <option value="personal">Personal Workspace</option>
                <option value="business">Business (Alphabet Infosystems)</option>
              </select>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B]"
              >
                <option value="fact">Fact</option>
                <option value="preference">Preference</option>
                <option value="decision">Decision</option>
                <option value="project">Project</option>
                <option value="business">Business</option>
                <option value="relationship">Relationship</option>
              </select>
              <select
                value={newImportance}
                onChange={(e) => setNewImportance(Number(e.target.value))}
                className="rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B]"
              >
                <option value={5}>Importance 5 (Critical)</option>
                <option value={4}>Importance 4 (High)</option>
                <option value={3}>Importance 3 (Normal)</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Memory title..."
              className="w-full rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#18181B]"
            />
            <textarea
              required
              rows={3}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Concise factual detail to remember..."
              className="w-full rounded-lg border border-[#BDB9B0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#18181B]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-[#D6D3CD] px-3 py-1.5 text-xs font-medium text-[#4A4945]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#A04E32] hover:bg-[#884028] text-white px-4 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Memory"}
              </button>
            </div>
          </form>
        </SurfaceCard>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-lg border border-[#D6D3CD] bg-white p-1">
            {(["all", "personal", "business"] as const).map((ws) => (
              <button
                key={ws}
                type="button"
                onClick={() => setWorkspace(ws)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                  workspace === ws
                    ? "bg-[#18181B] text-white"
                    : "text-[#4A4945] hover:text-[#18181B]"
                }`}
              >
                {ws}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-lg border border-[#D6D3CD] bg-white p-1">
            {[
              { id: "all", label: "All" },
              { id: "approved", label: "Approved" },
              { id: "pending_review", label: "Pending Review" },
              { id: "pinned", label: "Pinned" },
            ].map((rf) => (
              <button
                key={rf.id}
                type="button"
                onClick={() =>
                  setReviewFilter(
                    rf.id as "all" | "approved" | "pending_review" | "pinned"
                  )
                }
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  reviewFilter === rf.id
                    ? "bg-[#A04E32] text-white"
                    : "text-[#4A4945] hover:text-[#18181B]"
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#D6D3CD] bg-white px-3 py-1.5 sm:w-64">
          <Search className="h-3.5 w-3.5 text-[#6B6963]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search memories..."
            className="flex-1 bg-transparent text-xs text-[#18181B] outline-none"
          />
        </div>
      </div>

      {loading ? (
        <SurfaceCard className="p-6">
          <div className="h-24 rounded-lg bg-[#FAF9F7] animate-pulse" />
        </SurfaceCard>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={<Brain className="h-5 w-5" />}
          title="No memories match this filter"
          description="Add a memory manually or review memories extracted from SAMIRA Chat."
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((m) => (
            <SurfaceCard key={m.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    variant={m.workspaceType === "business" ? "blue" : "lavender"}
                  >
                    {m.workspaceType}
                  </StatusBadge>
                  <StatusBadge variant="neutral">{m.category}</StatusBadge>
                  <StatusBadge
                    variant={
                      m.reviewStatus === "approved"
                        ? "success"
                        : m.reviewStatus === "pending_review"
                        ? "warning"
                        : "danger"
                    }
                  >
                    {m.reviewStatus === "pending_review"
                      ? "Pending Review"
                      : m.reviewStatus}
                  </StatusBadge>
                  {m.isPinned ? (
                    <StatusBadge variant="gold">Pinned</StatusBadge>
                  ) : null}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title={m.isPinned ? "Unpin" : "Pin"}
                    onClick={() => void patchMemory(m.id, { isPinned: !m.isPinned })}
                    className={`h-7 w-7 rounded-md border flex items-center justify-center transition ${
                      m.isPinned
                        ? "border-[#A04E32] bg-[#FDF8EC] text-[#8A691E]"
                        : "border-[#D6D3CD] text-[#6B6963] hover:text-[#18181B]"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>

                  {m.reviewStatus !== "approved" ? (
                    <button
                      type="button"
                      title="Approve for retrieval"
                      onClick={() =>
                        void patchMemory(m.id, { reviewStatus: "approved" })
                      }
                      className="h-7 w-7 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] flex items-center justify-center"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    title="Edit"
                    onClick={() => {
                      setEditingId(m.id);
                      setEditTitle(m.title);
                      setEditContent(m.content);
                    }}
                    className="h-7 w-7 rounded-md border border-[#D6D3CD] text-[#6B6963] hover:text-[#A04E32] flex items-center justify-center"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    title="Delete"
                    onClick={() => void deleteMemory(m.id)}
                    className="h-7 w-7 rounded-md border border-[#D6D3CD] text-[#6B6963] hover:border-[#FECACA] hover:text-[#B91C1C] flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {editingId === m.id ? (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#BDB9B0] px-3 py-1.5 text-sm font-medium text-[#18181B]"
                  />
                  <textarea
                    rows={2}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full rounded-lg border border-[#BDB9B0] px-3 py-1.5 text-xs text-[#18181B]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D6D3CD] px-2.5 py-1 text-xs text-[#4A4945]"
                    >
                      <X className="h-3 w-3" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void patchMemory(m.id, {
                          title: editTitle,
                          content: editContent,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-[#A04E32] text-white px-3 py-1 text-xs font-medium"
                    >
                      <Check className="h-3 w-3" /> Save
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="text-sm font-semibold text-[#18181B]">{m.title}</h3>
                  <p className="text-xs text-[#4A4945] mt-1 leading-relaxed">
                    {m.content}
                  </p>
                </div>
              )}
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}
