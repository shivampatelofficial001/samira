"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Mic, Send, Sparkles } from "lucide-react";

export function AskSamiraCard() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = prompt.trim();
    if (q) {
      router.push(`/dashboard/chat?q=${encodeURIComponent(q)}`);
    } else {
      router.push("/dashboard/chat");
    }
  }

  return (
    <section
      aria-label="Ask SAMIRA"
      className="bg-white/70 backdrop-blur-xl border border-white rounded-[22px] p-4 shadow-[0_12px_32px_-8px_rgba(47,107,255,0.10)] flex flex-col gap-4"
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EFF0FF] text-[#0051DF]">
            <Sparkles className="h-4 w-4 stroke-[1.75]" />
          </span>
          <h2 className="text-[18px] font-semibold text-[#0B1C30]">
            Ask SAMIRA
          </h2>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6FBF6] border border-[#006B5F]/20 text-[#006B5F] text-xs font-medium">
          <span className="w-2 h-2 rounded-full bg-[#006B5F]" />
          <span>AI Ready</span>
        </span>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 p-1.5 rounded-full bg-white/90 border border-[#C3C5D8] shadow-xs focus-within:border-[#2F6BFF] focus-within:ring-2 focus-within:ring-[#2F6BFF]/20"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Type your message..."
          className="flex-1 min-w-0 bg-transparent border-0 pl-3.5 pr-2 py-2 text-sm text-[#0B1C30] placeholder:text-[#434655] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => router.push("/dashboard/chat")}
          aria-label="Voice input"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#EFF4FF] text-[#434655] hover:text-[#0B1C30] transition shrink-0"
        >
          <Mic className="h-4 w-4 stroke-[1.75]" />
        </button>
        <button
          type="submit"
          aria-label="Send message"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#0051DF] text-white shadow-md hover:bg-[#2F6BFF] active:scale-95 transition shrink-0"
        >
          <Send className="h-4 w-4 stroke-[1.75]" />
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPrompt("Plan my day")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/85 border border-[#C3C5D8] text-[#0B1C30] text-xs font-medium hover:bg-[#EFF0FF] hover:border-[#2F6BFF] transition"
        >
          <span>Plan my day</span>
        </button>
        <button
          type="button"
          onClick={() => setPrompt("Summarize Alphabet Infosystems priorities")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/85 border border-[#C3C5D8] text-[#0B1C30] text-xs font-medium hover:bg-[#EFF0FF] hover:border-[#2F6BFF] transition"
        >
          <FileText className="h-3.5 w-3.5 text-[#0051DF] stroke-[1.75]" />
          <span>Analyze business</span>
        </button>
      </div>
    </section>
  );
}
