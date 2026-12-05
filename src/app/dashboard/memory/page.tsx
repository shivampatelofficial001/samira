"use client";

import { useEffect, useState } from "react";
import { Brain, Pencil, Plus, Search, Trash2, X } from "lucide-react";

interface MemoryItem {
  id: string;
  workspaceType: "personal" | "business";
  category: string;
  title: string;
  content: string;
  importance: number;
  updatedAt: string;
}

export default function MemoryPage() {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterWorkspace, setFilterWorkspace] = useState<
    "all" | "personal" | "business"
  >("all");
  const [query, setQuery] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [workspaceType, setWorkspaceType] = useState<"personal" | "business">(
    "personal"
  );
  const [category, setCategory] = useState("preference");
  const [importance, setImportance] = useState(4);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (filterWorkspace !== "all") params.set("workspace", filterWorkspace);
    if (query.trim()) params.set("q", query.trim());

    fetch(`/api/memories?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.memories) {
          setMemories(data.memories);
        }
      })
      .catch(() => {
        // Ignore transient fetch errors
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filterWorkspace, query, reloadKey]);

  function openNewForm() {
    setEditingId(null);
    setTitle("");
    setContent("");
    setWorkspaceType(
      filterWorkspace === "business" ? "business" : "personal"
    );
    setCategory("preference");
    setImportance(4);
    setError(null);
    setShowForm(true);
  }

  function openEditForm(item: MemoryItem) {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setWorkspaceType(item.workspaceType);
    setCategory(item.category);
    setImportance(item.importance);
    setError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const url = editingId ? `/api/memories/${editingId}` : "/api/memories";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          workspaceType,
          category,
          importance,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? "Failed to save memory.");
      }

      setShowForm(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/memories/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMemories((prev) => prev.filter((m) => m.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
            <Brain className="h-3.5 w-3.5" /> Memory Engine (pgvector)
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 mt-0.5">
            Samira Memory Inspector
          </h1>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0051DF] hover:bg-[#0044BD] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-3.5 py-2 text-xs font-medium shadow-sm hover:bg-[#0044BD] transition"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Memory</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="inline-flex rounded-xl bg-neutral-200/60 p-1 self-start">
          {(["all", "personal", "business"] as const).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => setFilterWorkspace(ws)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                filterWorkspace === ws
                  ? "bg-white text-neutral-950 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              {ws === "business" ? "Business" : ws}
            </button>
          ))}
        </div>

        <div className="flex-1 flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-black/[0.06]">
          <Search className="h-4 w-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stored memories..."
            className="w-full bg-transparent text-xs outline-none placeholder:text-neutral-400"
          />
        </div>
      </div>

      {/* Add / Edit Modal Card */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.08] shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {editingId ? "Edit Memory" : "New Long-Term Memory"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-neutral-400 hover:text-neutral-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {!editingId && (
              <select
                value={workspaceType}
                onChange={(e) =>
                  setWorkspaceType(e.target.value as "personal" | "business")
                }
                className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none"
              >
                <option value="personal">Personal</option>
                <option value="business">Alphabet Infosystems</option>
              </select>
            )}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none"
            >
              <option value="preference">Preference</option>
              <option value="decision">Decision</option>
              <option value="project">Project</option>
              <option value="business">Business</option>
              <option value="relationship">Relationship</option>
              <option value="fact">Fact</option>
            </select>
            <select
              value={importance}
              onChange={(e) => setImportance(Number(e.target.value))}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none"
            >
              <option value={5}>Importance 5 (Critical)</option>
              <option value={4}>Importance 4 (High)</option>
              <option value={3}>Importance 3 (Normal)</option>
            </select>
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short title (e.g., Preferred communication language)"
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-neutral-900"
          />

          <textarea
            required
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Exact fact, preference, or decision..."
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-neutral-900"
          />

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-neutral-200 px-3.5 py-2 text-xs font-medium text-neutral-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0051DF] hover:bg-[#0044BD] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-4 py-2 text-xs font-medium disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Memory"}
            </button>
          </div>
        </form>
      )}

      {/* Memories List */}
      {loading ? (
        <div className="bg-white rounded-2xl p-6 text-xs text-neutral-500 ring-1 ring-black/[0.05]">
          Loading memories...
        </div>
      ) : memories.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center ring-1 ring-black/[0.05]">
          <Brain className="h-6 w-6 text-neutral-400 mx-auto" />
          <p className="text-sm font-medium text-neutral-800 mt-3">
            No stored memories yet
          </p>
          <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
            Add a memory manually or share preferences and project details in
            Samira Chat.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {memories.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium uppercase text-neutral-700">
                    {item.workspaceType}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                    {item.category}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">
                    P{item.importance}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-neutral-950 mt-2">
                  {item.title}
                </h3>
                <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                  {item.content}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditForm(item)}
                  aria-label="Edit memory"
                  className="h-8 w-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-neutral-950"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label="Delete memory"
                  className="h-8 w-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
