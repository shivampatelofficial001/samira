"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Send, Sparkles, User } from "lucide-react";

const quickPrompts = [
  "Today's Alphabet Infosystems priorities",
  "Review pending Action Guardian items",
  "Plan my day in Gujarati",
];

export function AskSamiraCard() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [workspace, setWorkspace] = useState<"personal" | "business">("personal");

  function navigateToSalon(text: string) {
    const q = text.trim();
    const params = new URLSearchParams();
    params.set("workspace", workspace);
    if (q) params.set("q", q);
    router.push(`/dashboard/chat?${params.toString()}`);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateToSalon(prompt);
  }

  return (
    <section
      aria-label="Ask SAMIRA"
      className="bg-white border border-[#D6D3CD] rounded-[24px] p-5 shadow-[0_8px_28px_-8px_rgba(11,28,48,0.06)] flex flex-col gap-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F5ECE8] text-[#884028]">
            <Sparkles className="h-4 w-4 stroke-[1.8]" />
          </span>
          <div>
            <h2 className="font-display text-[20px] font-medium text-[#18181B] leading-tight">
              Ask SAMIRA
            </h2>
            <p className="text-xs text-[#6B6963]">
              Workspace-isolated intelligence in Gujarati, Hindi, or English
            </p>
          </div>
        </div>
      </header>

      {/* Workspace Pill Switch */}
      <div className="inline-flex self-start p-1 rounded-full bg-[#F3F2EF] border border-[#D6D3CD]">
        <button
          type="button"
          onClick={() => setWorkspace("personal")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
            workspace === "personal"
              ? "bg-[#A04E32] text-white shadow-xs"
              : "text-[#4A4945] hover:text-[#18181B]"
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Personal</span>
        </button>
        <button
          type="button"
          onClick={() => setWorkspace("business")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
            workspace === "business"
              ? "bg-[#18181B] text-white shadow-xs"
              : "text-[#4A4945] hover:text-[#18181B]"
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>Business</span>
        </button>
      </div>

      {/* Floating Pill Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 p-1.5 pl-4 rounded-full bg-[#F3F2EF]/80 border border-[#D6D3CD] focus-within:border-[#A04E32] focus-within:bg-white transition-colors"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask Samira to plan your day, review tasks, or draft..."
          className="flex-1 bg-transparent text-sm text-[#18181B] placeholder:text-[#6B6963] focus:outline-none min-w-0"
        />
        <button
          type="submit"
          aria-label="Ask Samira"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#A04E32] text-white text-xs font-medium transition-colors shrink-0"
        >
          <span>Ask</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => navigateToSalon(q)}
            className="px-3 py-1.5 rounded-full bg-[#F3F2EF] hover:bg-[#F5ECE8] border border-[#D6D3CD] text-xs text-[#884028] font-medium transition-colors"
          >
            {q}
          </button>
        ))}
      </div>
    </section>
  );
}
