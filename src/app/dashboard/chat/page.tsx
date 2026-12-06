"use client";

import Image from "next/image";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Briefcase,
  History,
  Mic,
  MicOff,
  Plus,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  parseVoiceCommand,
  speakText,
  startListening,
  stopSpeaking,
  type RecognitionController,
} from "@/lib/voice/engine";

type LangCode = "gu" | "hi" | "en";
type ProviderCode = "cloudflare" | "google" | "groq" | "openai";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface ConversationSummary {
  id: string;
  workspaceType: "personal" | "business";
  language: LangCode;
  title: string;
  updatedAt: string;
}

const quickPrompts: Record<LangCode, string[]> = {
  gu: [
    "આજના Alphabet Infosystems ના કામોની પ્રાથમિકતા નક્કી કરવામાં મદદ કરો",
    "મારા દિવસનું સરળ Personal planning checklist બનાવો",
  ],
  hi: [
    "आज के Alphabet Infosystems के कार्यों की प्राथमिकता तय करने में मदद करें",
    "मेरे दिन की सरल Personal planning checklist बनाएं",
  ],
  en: [
    "Help me prioritize today's Alphabet Infosystems engineering tasks",
    "Create a focused Personal productivity checklist for today",
  ],
};

const providerLabels: Record<ProviderCode, string> = {
  cloudflare: "CF",
  google: "Gemini",
  groq: "Groq",
  openai: "OpenAI",
};

const modelLabels: Record<ProviderCode, string> = {
  cloudflare: "llama-3.3-70b (Cloudflare)",
  google: "gemini-2.5-flash",
  groq: "llama-3.3-70b (Groq)",
  openai: "gpt-4o-mini",
};

export default function ChatPage() {
  const [language, setLanguage] = useState<LangCode>("gu");
  const [workspace, setWorkspace] = useState<"personal" | "business">("personal");
  const [provider, setProvider] = useState<ProviderCode>("cloudflare");
  const [availableProviders, setAvailableProviders] = useState<ProviderCode[]>([]);
  const [tokenInfo, setTokenInfo] = useState<{
    usedToday: number;
    limit: number;
    warning80: boolean;
  } | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(
    undefined
  );
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [input, setInput] = useState("");

  useEffect(() => {
    let active = true;
    const search = new URLSearchParams(window.location.search);
    const q = search.get("q");
    const ws = search.get("workspace");
    if (q || ws === "personal" || ws === "business") {
      Promise.resolve().then(() => {
        if (!active) return;
        if (ws === "personal" || ws === "business") setWorkspace(ws);
        if (q) setInput(q);
      });
    }
    return () => {
      active = false;
    };
  }, []);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<ConversationSummary[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<RecognitionController | null>(null);

  const applyStatus = useCallback(
    (data: {
      providers?: ProviderCode[];
      defaultProvider?: ProviderCode;
      usedToday?: number;
      limit?: number;
      warning80?: boolean;
    }) => {
      if (Array.isArray(data.providers) && data.providers.length > 0) {
        setAvailableProviders(data.providers);
        if (data.defaultProvider) {
          setProvider(data.defaultProvider);
        }
      } else {
        setAvailableProviders([]);
      }
      setTokenInfo({
        usedToday: data.usedToday ?? 0,
        limit: data.limit ?? 100000,
        warning80: Boolean(data.warning80),
      });
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          applyStatus(data);
        }
      })
      .catch(() => {
        // Ignore transient status fetch error
      });
    return () => {
      active = false;
    };
  }, [applyStatus]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function openHistoryDrawer() {
    setHistoryOpen(true);
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data.conversations ?? []);
      }
    } finally {
      setLoadingHistory(false);
    }
  }

  async function loadConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data?.conversation) {
      setConversationId(data.conversation.id);
      setWorkspace(
        data.conversation.workspaceType === "business" ? "business" : "personal"
      );
      setLanguage(
        data.conversation.language === "hi" || data.conversation.language === "en"
          ? data.conversation.language
          : "gu"
      );
      setMessages(
        (data.messages ?? []).map((m: { id: string; role: string; content: string }) => ({
          id: m.id,
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        }))
      );
      setHistoryOpen(false);
    }
  }

  async function deleteConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (res.ok) {
      setHistoryList((prev) => prev.filter((c) => c.id !== id));
      if (conversationId === id) {
        setConversationId(undefined);
        setMessages([]);
      }
    }
  }

  function startNewChat() {
    stopSpeaking();
    setConversationId(undefined);
    setMessages([]);
    setFallbackNotice(null);
    setError(null);
  }

  const sendText = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || streaming) return;

      const cmd = parseVoiceCommand(trimmed);
      if (cmd.type === "new_chat") {
        setConversationId(undefined);
        setMessages([]);
        setInput("");
        return;
      }
      if (cmd.type === "switch_workspace") {
        setWorkspace(cmd.workspace);
        setInput("");
        return;
      }

      setError(null);
      setFallbackNotice(null);

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: trimmed,
      };
      const assistantId = crypto.randomUUID();
      const nextHistory = [...messages, userMsg];

      setMessages([
        ...nextHistory,
        { id: assistantId, role: "assistant", content: "" },
      ]);
      setInput("");
      setStreaming(true);

      let finalAssistantText = "";

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId,
            workspace,
            language,
            provider,
            messages: nextHistory.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error ?? `Request failed (${res.status})`);
        }

        const returnedConvId = res.headers.get("X-Samira-Conversation-Id");
        if (returnedConvId) setConversationId(returnedConvId);
        const returnedAgent = res.headers.get("X-Samira-Agent-Name");
        if (returnedAgent) setActiveAgent(returnedAgent);
        const usedFallback = res.headers.get("X-Samira-Fallback") === "true";
        const usedProvider = res.headers.get("X-Samira-Provider");
        if (usedFallback && usedProvider) {
          setFallbackNotice(
            `Switched automatically to ${usedProvider.toUpperCase()} because requested provider key was unavailable.`
          );
        }

        if (!res.body) {
          throw new Error("Empty response stream.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          if (chunk) {
            finalAssistantText += chunk;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + chunk } : m
              )
            );
          }
        }

        if (autoSpeak && finalAssistantText.trim()) {
          speakText(finalAssistantText, language);
        }

        const statusRes = await fetch("/api/ai/status");
        if (statusRes.ok) {
          applyStatus(await statusRes.json());
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to get AI response.";
        setError(msg);
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantId || m.content)
        );
      } finally {
        setStreaming(false);
      }
    },
    [
      applyStatus,
      autoSpeak,
      conversationId,
      language,
      messages,
      provider,
      streaming,
      workspace,
    ]
  );

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setError(null);
    setListening(true);
    recognitionRef.current = startListening({
      lang: language,
      onResult: (transcript, isFinal) => {
        setInput(transcript);
        if (isFinal && transcript.trim()) {
          setListening(false);
          void sendText(transcript);
        }
      },
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendText(input);
  }

  const displayedProviders: ProviderCode[] =
    availableProviders.length > 0
      ? availableProviders
      : ["cloudflare", "google", "groq"];

  return (
    <div className="relative flex flex-col h-[calc(100dvh-13.5rem)] md:h-[calc(100vh-5rem)] bg-white rounded-2xl border border-[#C3C6D7] shadow-[0_6px_24px_-6px_rgba(0,81,223,0.12)] overflow-hidden">
      {/* Top Controls Bar */}
      <div className="px-3.5 py-2.5 border-b border-[#C3C6D7]/70 flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="inline-flex rounded-xl bg-[#EFF0FF] p-1 border border-[#C3C6D7]/60">
          <button
            type="button"
            onClick={() => setWorkspace("personal")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              workspace === "personal"
                ? "bg-[#0051DF] text-white shadow-sm"
                : "text-[#434655]/70 hover:text-[#0B1C30]"
            }`}
          >
            <User className="h-3 w-3" />
            <span>Personal</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspace("business")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              workspace === "business"
                ? "bg-[#0051DF] text-white shadow-sm"
                : "text-[#434655]/70 hover:text-[#0B1C30]"
            }`}
          >
            <Briefcase className="h-3 w-3" />
            <span>Business</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-[#EFF0FF] p-1 border border-[#C3C6D7]/60">
            {displayedProviders.map((p) => {
              const enabled = availableProviders.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  disabled={!enabled}
                  onClick={() => setProvider(p)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    provider === p
                      ? "bg-white text-[#0B1C30] shadow-sm"
                      : "text-[#434655]/65 hover:text-[#0B1C30]"
                  } disabled:opacity-40`}
                >
                  {providerLabels[p]}
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-xl bg-[#EFF0FF] p-1 border border-[#C3C6D7]/60">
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
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  language === item.code
                    ? "bg-white text-[#0B1C30] shadow-sm"
                    : "text-[#434655]/65 hover:text-[#0B1C30]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (autoSpeak) stopSpeaking();
              setAutoSpeak((v) => !v);
            }}
            aria-label="Toggle voice output"
            className={`h-7 w-7 rounded-lg border flex items-center justify-center transition ${
              autoSpeak
                ? "border-[#9671F6] bg-[#9671F6] text-white"
                : "border-[#C3C6D7] bg-white text-[#434655]"
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={openHistoryDrawer}
            aria-label="Conversation history"
            className="h-7 w-7 rounded-lg border border-[#C3C6D7] bg-white flex items-center justify-center text-[#434655] hover:bg-[#EFF0FF]"
          >
            <History className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={startNewChat}
            aria-label="New conversation"
            className="h-7 w-7 rounded-lg border border-[#C3C6D7] bg-white flex items-center justify-center text-[#434655] hover:bg-[#EFF0FF]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Token Budget Bar */}
      {tokenInfo && (
        <div
          className={`px-4 py-1.5 border-b flex items-center justify-between text-[11px] ${
            tokenInfo.warning80
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-[#F2F3FF] border-[#C3C6D7]/50 text-[#434655]/75"
          }`}
        >
          <span className="truncate">
            {availableProviders.length === 0
              ? "No AI API key configured in .env.local"
              : `${activeAgent ? `${activeAgent} • ` : ""}${modelLabels[provider]}`}
          </span>
          <span className="font-mono tabular-nums shrink-0 ml-2">
            {tokenInfo.usedToday.toLocaleString()} /{" "}
            {tokenInfo.limit.toLocaleString()}
          </span>
        </div>
      )}

      {fallbackNotice && (
        <div className="px-4 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-800">
          {fallbackNotice}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#F2F3FF]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="h-14 w-14 rounded-2xl bg-white/85 border border-white shadow-[0_10px_28px_-6px_rgba(47,107,255,0.22)] flex items-center justify-center mb-4 p-2">
              <Image
                src="/samira-stars-icon.png"
                alt="Samira"
                width={44}
                height={44}
                priority
                className="h-full w-full object-contain select-none"
              />
            </div>
            <h2 className="text-base font-bold tracking-tight text-[#0B1C30]">
              How can Samira help today?
            </h2>
            <p className="text-xs text-[#434655]/70 mt-1 max-w-sm leading-relaxed">
              Active context:{" "}
              <span className="font-semibold text-[#0051DF]">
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
                  onClick={() => void sendText(prompt)}
                  className="text-left rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium text-[#0B1C30] border border-[#C3C6D7] hover:border-[#0051DF] hover:bg-[#EFF0FF] transition"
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
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-[#0051DF] text-white shadow-[0_2px_8px_rgba(0,81,223,0.25)]"
                    : "bg-white text-[#0B1C30] border border-[#C3C6D7] shadow-[0_1px_3px_rgba(11,28,48,0.04)]"
                }`}
              >
                {m.content || (streaming ? "..." : "")}
                {m.role === "assistant" && m.content && !streaming && (
                  <button
                    type="button"
                    onClick={() => speakText(m.content, language)}
                    aria-label="Speak response"
                    className="ml-2 inline-flex align-middle text-[#9671F6] hover:text-[#0051DF]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Floating Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-white border-t border-[#C3C6D7]/70"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-[#C3C6D7] bg-[#F2F3FF] px-3 py-1.5 focus-within:border-[#0051DF] focus-within:bg-white transition">
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label="Voice input"
            className={`h-8 w-8 rounded-xl flex items-center justify-center transition shrink-0 ${
              listening
                ? "bg-[#DC2626] text-white"
                : "text-[#434655] hover:bg-[#C3C6D7]/50"
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <input
            type="text"
            value={input}
            disabled={streaming}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? "Listening..."
                : language === "gu"
                ? "Samira ને કંઈ પણ પૂછો..."
                : language === "hi"
                ? "Samira से कुछ भी पूछें..."
                : "Ask Samira anything..."
            }
            className="flex-1 bg-transparent py-1.5 text-sm text-[#0B1C30] outline-none placeholder:text-[#434655]/45 disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="h-8 w-8 rounded-xl bg-[#0051DF] text-white flex items-center justify-center hover:bg-[#434655] disabled:opacity-40 transition shrink-0"
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Saved Conversations History Drawer */}
      {historyOpen && (
        <div
          className="absolute inset-0 z-30 bg-[#0B1C30]/25 backdrop-blur-xs flex justify-end"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="w-72 sm:w-80 bg-white h-full border-l border-[#C3C6D7] flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#C3C6D7]/70 flex items-center justify-between bg-[#F2F3FF]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#434655]">
                Saved Conversations
              </h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-[#434655]/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {loadingHistory ? (
                <p className="text-xs text-[#434655]/60 p-3">Loading...</p>
              ) : historyList.length === 0 ? (
                <p className="text-xs text-[#434655]/60 p-3">
                  No saved conversations yet.
                </p>
              ) : (
                historyList.map((conv) => (
                  <div
                    key={conv.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                      conv.id === conversationId
                        ? "border-[#0051DF] bg-[#EFF0FF]"
                        : "border-[#C3C6D7]/70 hover:bg-[#F2F3FF]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void loadConversation(conv.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-xs font-semibold text-[#0B1C30] truncate">
                        {conv.title}
                      </p>
                      <p className="text-[10px] text-[#434655]/65 uppercase mt-0.5">
                        {conv.workspaceType} • {conv.language}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteConversation(conv.id)}
                      aria-label="Delete conversation"
                      className="text-[#434655]/50 hover:text-[#DC2626] p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
