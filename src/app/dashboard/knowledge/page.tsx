"use client";

import { useEffect, useState } from "react";
import { BookOpen, Plus, Search, Trash2, X } from "lucide-react";

interface KnowledgeDoc {
  id: string;
  workspaceType: "personal" | "business";
  category: string;
  title: string;
  content: string;
}

export default function KnowledgeCenterPage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [query, setQuery] = useState("");
  const [workspaceFilter, setWorkspaceFilter] = useState<
    "all" | "business" | "personal"
  >("all");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [workspaceType, setWorkspaceType] = useState<"business" | "personal">(
    "business"
  );
  const [category, setCategory] = useState("technical");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (workspaceFilter !== "all") params.set("workspace", workspaceFilter);
    if (query.trim()) params.set("q", query.trim());

    fetch(`/api/knowledge?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.docs) {
          setDocs(data.docs);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceFilter, query, reloadKey]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, workspaceType, category }),
      });
      if (res.ok) {
        setTitle("");
        setContent("");
        setShowForm(false);
        setReloadKey((k) => k + 1);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/knowledge/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
            <BookOpen className="h-3.5 w-3.5" /> Knowledge Center
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 mt-0.5">
            Documents &amp; Notes
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0051DF] hover:bg-[#0044BD] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-3.5 py-2 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Document</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="inline-flex rounded-xl bg-neutral-200/60 p-1 self-start">
          {(["all", "business", "personal"] as const).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => setWorkspaceFilter(ws)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                workspaceFilter === ws
                  ? "bg-white text-neutral-950 shadow-sm"
                  : "text-neutral-600"
              }`}
            >
              {ws}
            </button>
          ))}
        </div>

        <div className="flex-1 flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-black/[0.06]">
          <Search className="h-4 w-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Semantic search notes, specs, business docs..."
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.08] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Index New Document</h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-neutral-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={workspaceType}
              onChange={(e) =>
                setWorkspaceType(e.target.value as "business" | "personal")
              }
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs"
            >
              <option value="business">Alphabet Infosystems</option>
              <option value="personal">Personal</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs"
            >
              <option value="technical">Technical Doc</option>
              <option value="business">Business Info</option>
              <option value="project_note">Project Note</option>
              <option value="reference">Reference</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document title"
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none"
          />
          <textarea
            required
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste technical spec, architecture note, or business reference..."
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0051DF] hover:bg-[#0044BD] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-4 py-2 text-xs font-medium"
            >
              {saving ? "Indexing..." : "Save & Index"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl p-6 text-xs text-neutral-500 ring-1 ring-black/[0.05]">
          Loading documents...
        </div>
      ) : docs.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center ring-1 ring-black/[0.05]">
          <BookOpen className="h-6 w-6 text-neutral-400 mx-auto" />
          <p className="text-sm font-medium mt-3">No knowledge documents yet</p>
          <p className="text-xs text-neutral-500 mt-1">
            Store technical specs, project notes, and business documentation here.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl p-4 ring-1 ring-black/[0.05] flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium uppercase text-neutral-700">
                    {doc.workspaceType}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                    {doc.category}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-neutral-950 mt-2">
                  {doc.title}
                </h3>
                <p className="text-xs text-neutral-600 mt-1 whitespace-pre-wrap">
                  {doc.content}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(doc.id)}
                aria-label="Delete document"
                className="text-neutral-400 hover:text-red-600 p-1 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
