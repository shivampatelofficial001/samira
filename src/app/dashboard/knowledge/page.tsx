"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Plus, Search, Trash2, Upload } from "lucide-react";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  StatusBadge,
  SurfaceCard,
} from "@/components/ui/LuxuryPrimitives";

interface KnowledgeDoc {
  id: string;
  workspaceType: "personal" | "business";
  category: string;
  title: string;
  content: string;
  updatedAt: string;
}

export default function KnowledgeCenterPage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [workspace, setWorkspace] = useState<"all" | "personal" | "business">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newWorkspace, setNewWorkspace] = useState<"personal" | "business">("business");
  const [newCategory, setNewCategory] = useState("technical");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (workspace !== "all") params.set("workspace", workspace);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/knowledge?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load knowledge documents.");
      const data = await res.json();
      setDocs(data.docs ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents.");
    } finally {
      setLoading(false);
    }
  }, [workspace, search]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams();
        if (workspace !== "all") params.set("workspace", workspace);
        if (search.trim()) params.set("q", search.trim());
        const res = await fetch(`/api/knowledge?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to load knowledge documents.");
        const data = await res.json();
        if (active) {
          setDocs(data.docs ?? []);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load documents.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [workspace, search]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024) {
      setError("Uploaded text/markdown document must be under 100KB.");
      return;
    }
    const text = await file.text();
    setNewTitle(file.name.replace(/\.(md|txt|json)$/i, "").slice(0, 150));
    setNewContent(text.slice(0, 9900));
    setShowCreate(true);
    e.target.value = "";
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: newWorkspace,
          category: newCategory,
          title: newTitle.trim(),
          content: newContent.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to save knowledge document.");
      setNewTitle("");
      setNewContent("");
      setShowCreate(false);
      await fetchDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save document.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/knowledge/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete document.");
      await fetchDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete document.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge Intelligence"
        title="Knowledge Center"
        description="Store and semantically search workspace technical notes, specs, and uploaded Markdown/text documents."
        actions={
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#0051DF]/50 px-3 py-2 text-xs font-medium text-[#0B1C30] cursor-pointer transition">
              <Upload className="h-3.5 w-3.5 text-[#0051DF]" />
              <span>Upload .md/.txt</span>
              <input
                type="file"
                accept=".txt,.md,.json,text/plain,text/markdown"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowCreate((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0051DF] hover:bg-[#0044BD] text-white px-3.5 py-2 text-xs font-medium transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Note</span>
            </button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      {showCreate ? (
        <SurfaceCard className="p-5">
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={newWorkspace}
                onChange={(e) =>
                  setNewWorkspace(e.target.value as "personal" | "business")
                }
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 py-2 text-xs text-[#0B1C30]"
              >
                <option value="business">Business (Alphabet Infosystems)</option>
                <option value="personal">Personal Workspace</option>
              </select>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 py-2 text-xs text-[#0B1C30]"
              >
                <option value="technical">Technical</option>
                <option value="business">Business</option>
                <option value="project_note">Project Note</option>
                <option value="reference">Reference</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Document title..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 py-2 text-sm text-[#0B1C30]"
            />
            <textarea
              required
              rows={5}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Paste or write technical documentation, architecture notes, or specs..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 py-2 text-xs text-[#0B1C30] font-sans tabular-nums"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0051DF] hover:bg-[#0044BD] text-white px-4 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                {saving ? "Indexing..." : "Save & Embed"}
              </button>
            </div>
          </form>
        </SurfaceCard>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1 self-start">
          {(["all", "business", "personal"] as const).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => setWorkspace(ws)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                workspace === ws
                  ? "bg-[#0B1C30] text-white"
                  : "text-[#475569] hover:text-[#0B1C30]"
              }`}
            >
              {ws}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 sm:w-72">
          <Search className="h-3.5 w-3.5 text-[#0051DF]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Semantic or keyword search..."
            className="flex-1 bg-transparent text-xs text-[#0B1C30] outline-none"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "all", label: "All Categories" },
          { key: "technical", label: "Technical" },
          { key: "business", label: "Business" },
          { key: "project_note", label: "Project Note" },
          { key: "reference", label: "Reference" },
        ].map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setCategoryFilter(cat.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
              categoryFilter === cat.key
                ? "bg-[#EAE6F5] border-[#3B2878]/25 text-[#3B2878]"
                : "bg-white border-[#E4E0EE] text-[#64748B] hover:text-[#0B1C30]"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {loading ? (
        <SurfaceCard className="p-6">
          <div className="h-24 rounded-lg bg-[#F8FAFD] animate-pulse" />
        </SurfaceCard>
      ) : docs.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No knowledge documents yet"
          description="Upload a .md/.txt file or add a note to power RAG retrieval inside SAMIRA Chat."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(categoryFilter === "all" ? docs : docs.filter((d) => d.category === categoryFilter)).map((doc) => (
            <SurfaceCard key={doc.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <StatusBadge
                    variant={doc.workspaceType === "business" ? "blue" : "lavender"}
                  >
                    {doc.workspaceType}
                  </StatusBadge>
                  <StatusBadge variant="neutral">{doc.category}</StatusBadge>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(doc.id)}
                  className="text-[#94A3B8] hover:text-[#B91C1C] transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <h3 className="text-sm font-semibold text-[#0B1C30]">{doc.title}</h3>
              <p className="text-xs text-[#475569] line-clamp-4 leading-relaxed whitespace-pre-wrap">
                {doc.content}
              </p>
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}
