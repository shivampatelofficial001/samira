"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Plus, Search, Trash2 } from "lucide-react";

interface TaskItem {
  id: string;
  workspaceType: "personal" | "business";
  title: string;
  priority: "low" | "medium" | "high";
  status: "pending" | "in_progress" | "completed";
}

export function WorkspaceTaskBoard({
  workspaceType,
}: {
  workspaceType: "personal" | "business";
}) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"all" | "high" | "medium" | "low">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "completed">("all");

  useEffect(() => {
    let active = true;
    fetch(`/api/tasks?workspace=${workspaceType}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.tasks) {
          setTasks(data.tasks);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceType]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean || saving) return;
    setSaving(true);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceType, title: clean, priority }),
      });
      if (res.ok) {
        const data = await res.json();
        setTasks((prev) => prev.some((t) => t.id === data.task.id) ? prev : [data.task, ...prev]);
        setTitle("");
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(task: TaskItem) {
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
      );
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    }
  }

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#E4E0EE] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#0B1C30]">
          {workspaceType === "business"
            ? "Alphabet Infosystems Tasks"
            : "Personal Tasks & Reminders"}
        </h2>
        <span className="text-xs font-sans tabular-nums text-neutral-400">
          {tasks.filter((t) => t.status !== "completed").length} open
        </span>
      </div>

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new task..."
          className="flex-1 rounded-xl border border-[#E4E0EE] bg-[#FAFBFD] px-3 py-2 text-sm outline-none focus:border-[#0051DF] focus:bg-white"
        />
        <div className="flex gap-2">
          <select
            value={priority}
            onChange={(e) =>
              setPriority(e.target.value as "low" | "medium" | "high")
            }
            className="rounded-xl border border-[#E4E0EE] bg-[#F4F2F9] px-2.5 py-2 text-xs font-medium outline-none"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0051DF] hover:bg-[#0044BD] shadow-[0_6px_18px_rgba(0,81,223,0.22)] text-white px-3.5 py-2 text-xs font-medium disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {!loading && tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter tasks..."
              className="w-full rounded-full border border-[#E4E0EE] bg-[#F4F2F9]/60 pl-8 pr-3 py-1.5 text-xs text-[#0B1C30] outline-none focus:border-[#0051DF] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-1">
            {(["all", "high", "medium", "low"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize border transition-colors ${
                  priorityFilter === p
                    ? "bg-[#EAE6F5] border-[#3B2878]/25 text-[#3B2878]"
                    : "bg-white border-[#E4E0EE] text-[#64748B]"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {(["all", "open", "completed"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize border transition-colors ${
                  statusFilter === st
                    ? "bg-[#0B1C30] border-[#0B1C30] text-white"
                    : "bg-white border-[#E4E0EE] text-[#64748B]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#64748B]">Loading tasks...</p>
      ) : tasks.length === 0 ? (
        <p className="text-xs text-[#64748B] py-3">
          No tasks yet in this workspace.
        </p>
      ) : (
        <div className="divide-y divide-neutral-100">
          {tasks
            .filter((t) => {
              if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
              if (statusFilter === "open" && t.status === "completed") return false;
              if (statusFilter === "completed" && t.status !== "completed") return false;
              if (searchQuery.trim() && !t.title.toLowerCase().includes(searchQuery.trim().toLowerCase())) return false;
              return true;
            })
            .map((task) => {
            const done = task.status === "completed";
            return (
              <div
                key={task.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => toggleStatus(task)}
                  className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-neutral-400 shrink-0" />
                  )}
                  <span
                    className={`text-sm truncate ${
                      done ? "line-through text-neutral-400" : "text-[#0B1C30]"
                    }`}
                  >
                    {task.title}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                      task.priority === "high"
                        ? "bg-rose-50 text-rose-700"
                        : task.priority === "medium"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-[#F4F2F9] text-[#4A5568]"
                    }`}
                  >
                    {task.priority}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(task.id)}
                    aria-label="Delete task"
                    className="text-neutral-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
