"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Send, Sparkles, User } from "lucide-react";

export function AskSamiraCard() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [workspace, setWorkspace] = useState<"personal" | "business">("personal");

  const launchChat = (text: string) => {
    const clean = text.trim();
    const params = new URLSearchParams();
    params.set("workspace", workspace);
    if (clean) params.set("q", clean);
    router.push(`/dashboard/chat?${params.toString()}`);
  };

  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(11,28,48,0.04)] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4EEFF] text-[#0051DF]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#0B1C30]">
              Ask SAMIRA
            </h2>
            <p className="text-xs text-[#64748B]">
              Workspace-isolated intelligence in Gujarati, Hindi, or English
            </p>
          </div>
        </div>

        {/* Personal / Business Workspace Switcher */}
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setWorkspace("personal")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              workspace === "personal"
                ? "bg-[#0051DF] text-white shadow-xs"
                : "text-[#475569] hover:text-[#0B1C30]"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            <span>Personal</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspace("business")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              workspace === "business"
                ? "bg-[#0B1C30] text-white shadow-xs"
                : "text-[#475569] hover:text-[#0B1C30]"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Business</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          launchChat(prompt);
        }}
        className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 py-2 focus-within:border-[#0051DF] focus-within:bg-white transition"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            workspace === "business"
              ? "Ask about Alphabet Infosystems projects, workflows, or strategy..."
              : "Ask Samira to plan your day, review tasks, or recall a memory..."
          }
          className="flex-1 bg-transparent text-sm text-[#0B1C30] outline-none placeholder:text-[#94A3B8]"
        />
        <button
          type="submit"
          aria-label="Send to Samira Chat"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0051DF] hover:bg-[#0044BD] text-white px-3.5 py-2 text-xs font-medium transition shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {[
          {
            label: "Plan my day",
            q: "મારા આજના દિવસનું practical planning અને priority tasks નક્કી કરવામાં મદદ કરો.",
          },
          {
            label: "Alphabet Infosystems priorities",
            q: "Alphabet Infosystems ના active projects અને આજની મુખ્ય priorities summarize કરો.",
          },
          {
            label: "Review pending approvals",
            q: "Action Guardian માં મારા pending approvals અને risks વિશે જણાવો.",
          },
        ].map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => launchChat(chip.q)}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] hover:border-[#0051DF]/40 hover:bg-[#EFF4FF] px-3 py-1.5 text-xs font-medium text-[#334155] hover:text-[#0051DF] transition"
          >
            {chip.label}
          </button>
        ))}
      </div>
    </section>
  );
}
