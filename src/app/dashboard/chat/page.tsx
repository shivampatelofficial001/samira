"use client";

import { useState } from "react";
import { ArrowUp, Briefcase, Sparkles, User } from "lucide-react";

type LangCode = "gu" | "hi" | "en";

const quickPrompts: Record<LangCode, string[]> = {
  gu: [
    "આજના Alphabet Infosystems ના કામોની યાદી બનાવો",
    "મારા Personal tasks અને reminders બતાવો",
  ],
  hi: [
    "आज के Alphabet Infosystems के कार्यों की सूची बनाएं",
    "मेरे Personal tasks और reminders दिखाएं",
  ],
  en: [
    "Summarize today's Alphabet Infosystems priorities",
    "Review my Personal tasks and reminders",
  ],
};

export default function ChatPage() {
  const [language, setLanguage] = useState<LangCode>("gu");
  const [workspace, setWorkspace] = useState<"personal" | "business">("personal");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<
    Array<{ id: string; role: "user" | "assistant"; text: string }>
  >([]);

  function sendText(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userMsg = {
      id: crypto.randomUUID(),
      role: "user" as const,
      text: trimmed,
    };

    const replyText =
      language === "gu"
        ? "Phase 03 UI તૈયાર છે. Phase 04 માં AI provider જોડાયા પછી હું અહીંથી લાઇવ જવાબ અને ટાસ્ક એક્ઝિક્યુશન શરૂ કરીશ."
        : language === "hi"
        ? "Phase 03 UI तैयार है। Phase 04 में AI provider जुड़ने के बाद मैं यहाँ से लाइव जवाब और कार्य निष्पादन शुरू करूँगी।"
        : "Phase 03 UI shell is ready. Live AI streaming and tool execution will be connected in Phase 04.";

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: crypto.randomUUID(), role: "assistant", text: replyText },
    ]);
    setInput("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendText(input);
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-13.5rem)] md:h-[calc(100vh-5rem)] bg-white rounded-2xl ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
      {/* Top Controls Bar */}
      <div className="px-4 py-3 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2 bg-white">
        {/* Segmented Workspace Control */}
        <div className="inline-flex rounded-xl bg-neutral-100 p-1">
          <button
            type="button"
            onClick={() => setWorkspace("personal")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              workspace === "personal"
                ? "bg-white text-neutral-950 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <User className="h-3 w-3" />
            <span>Personal</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspace("business")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              workspace === "business"
                ? "bg-white text-neutral-950 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <Briefcase className="h-3 w-3" />
            <span>Business</span>
          </button>
        </div>

        {/* Segmented Language Control */}
        <div className="inline-flex rounded-xl bg-neutral-100 p-1">
          {(
            [
              { code: "gu", label: "ગુજ" },
              { code: "hi", label: "हिन्दी" },
              { code: "en", label: "EN" },
            ] as const
          ).map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLanguage(item.code)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                language === item.code
                  ? "bg-white text-neutral-950 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#FAFBFD]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="h-12 w-12 rounded-2xl bg-neutral-950 text-white flex items-center justify-center shadow-sm mb-4">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold tracking-tight text-neutral-950">
              How can Samira help today?
            </h2>
            <p className="text-xs text-neutral-500 mt-1 max-w-sm leading-relaxed">
              Active context:{" "}
              <span className="font-medium text-neutral-800">
                {workspace === "business"
                  ? "Alphabet Infosystems"
                  : "Personal Workspace"}
              </span>
            </p>

            <div className="mt-5 flex flex-col gap-2 w-full max-w-md">
              {quickPrompts[language].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendText(prompt)}
                  className="text-left rounded-xl bg-white px-3.5 py-2.5 text-xs text-neutral-700 ring-1 ring-black/[0.06] hover:ring-neutral-300 hover:bg-neutral-50 transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${
                m.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-neutral-950 text-white shadow-sm"
                    : "bg-white text-neutral-900 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Floating Composer */}
      <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-neutral-100">
        <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-[#FAFBFD] px-3 py-1.5 focus-within:border-neutral-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-neutral-900/5 transition">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === "gu"
                ? "Samira ને કંઈ પણ પૂછો..."
                : language === "hi"
                ? "Samira से कुछ भी पूछें..."
                : "Ask Samira anything..."
            }
            className="flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-neutral-400"
          />
          <button
            type="submit"
            className="h-8 w-8 rounded-xl bg-neutral-950 text-white flex items-center justify-center hover:bg-neutral-800 transition shrink-0"
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
