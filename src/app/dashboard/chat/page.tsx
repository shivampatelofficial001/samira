"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  Briefcase,
  Check,
  Copy,
  History,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Sparkles,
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
type BrainTierCode = "auto" | "fast" | "reasoning";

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
    "Prioritize today's most important tasks (reply in Gujarati)",
    "Create a focused personal planning checklist for today (reply in Gujarati)",
    "Summarize my saved notes and memories (reply in Gujarati)",
  ],
  hi: [
    "Prioritize today's most important tasks (reply in Hindi)",
    "Create a focused personal planning checklist for today (reply in Hindi)",
    "Summarize my saved notes and memories (reply in Hindi)",
  ],
  en: [
    "Prioritize today's most important tasks",
    "Create a focused Personal productivity checklist for today",
    "Summarize my saved notes and memories",
  ],
};

const providerLabels: Record<ProviderCode, string> = {
  cloudflare: "CF",
  google: "Gemini",
  groq: "Groq",
  openai: "OpenAI",
};

function getSalonGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning, Shivam";
  if (hour < 17) return "Good afternoon, Shivam";
  return "Good evening, Shivam";
}

export default function ChatPage() {
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    fetch("/api/ai/status").then((r) => (r.ok ? r.json() : null)).then((d) => setIsOwner(Boolean(d?.integrations))).catch(() => setIsOwner(false));
  }, []);
  const [language, setLanguage] = useState<LangCode>("en");
  const [workspace, setWorkspace] = useState<"personal" | "business">("personal");
  const [provider, setProvider] = useState<"auto" | ProviderCode>("auto");
  const [usedProviderLabel, setUsedProviderLabel] = useState<string | null>(null);
  const [brainTier, setBrainTier] = useState<BrainTierCode>("auto");
  const [usedTier, setUsedTier] = useState<string | null>(null);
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
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedTaskId, setSavedTaskId] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  async function copyMessageText(m: ChatMessage) {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopiedMessageId(m.id);
      setTimeout(() => setCopiedMessageId((prev) => (prev === m.id ? null : prev)), 2000);
    } catch {
      setError("Could not copy text to clipboard.");
    }
  }
  const [attachment, setAttachment] = useState<{
    name: string;
    mediaType: string;
    dataBase64?: string;
    textContent?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<ConversationSummary[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<RecognitionController | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    const ws = params.get("workspace");
    Promise.resolve().then(() => {
      if (!active) return;
      if (q) setInput(q);
      if (ws === "business" || ws === "personal") setWorkspace(ws);
    });
    return () => {
      active = false;
    };
  }, []);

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
        // Keep user's Auto / manual selection intact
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
        if (active && data) applyStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyStatus]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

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
        (data.messages ?? []).map(
          (m: { id: string; role: string; content: string }) => ({
            id: m.id,
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
          })
        )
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

  async function saveMessageAsTask(msg: ChatMessage) {
    const title = msg.content
      .split("\n")[0]
      .replace(/^[#*\-\d.\s]+/, "")
      .slice(0, 90)
      .trim();
    if (!title) return;

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: msg.content.slice(0, 600),
        workspaceType: workspace,
        priority: "medium",
      }),
    });
    if (res.ok) {
      setSavedTaskId(msg.id);
      setTimeout(() => setSavedTaskId(null), 2200);
    }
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
      setAttachment(null);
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
            provider: provider === "auto" ? undefined : provider,
            tier: brainTier,
            attachment: attachment ?? undefined,
            messages: nextHistory
              .filter((m) => m.content.trim().length > 0)
              .slice(-40)
              .map((m) => ({
                role: m.role,
                content: m.content.slice(0, 16000),
              })),
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error ?? `Request failed (${res.status})`);
        }

        const returnedConvId = res.headers.get("X-Samira-Conversation-Id");
        if (returnedConvId) {
          setConversationId(returnedConvId);
          if (typeof window !== "undefined") {
            window.history.replaceState(null, "", `/dashboard/chat?c=${returnedConvId}`);
          }
        }
        const returnedAgent = res.headers.get("X-Samira-Agent-Name");
        if (returnedAgent) setActiveAgent(returnedAgent);
        const returnedTier = res.headers.get("X-Samira-Brain-Tier");
        if (returnedTier) setUsedTier(returnedTier);
        const usedFallback = res.headers.get("X-Samira-Fallback") === "true";
        const usedProvider = res.headers.get("X-Samira-Provider");
        if (usedProvider) setUsedProviderLabel(usedProvider);
        if (usedFallback && usedProvider) {
          setFallbackNotice(
            `Switched automatically to ${usedProvider.toUpperCase()} because requested provider was unavailable.`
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

        if (!finalAssistantText.trim()) {
          throw new Error("No response received from AI provider. Please try again.");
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
      brainTier,
      conversationId,
      language,
      messages,
      provider,
      streaming,
      attachment,
      workspace,
    ]
  );

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isBinary = !(file.type.startsWith("text/") || /\.(txt|md|json|csv|ts|tsx|js|jsx)$/i.test(file.name));
    if (isBinary && file.size > 3 * 1024 * 1024) {
      setError("PDF & Image files must be under 3 MB.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("Text document size must be under 25 MB.");
      return;
    }
    setError(null);
    const isText =
      file.type.startsWith("text/") ||
      /\.(txt|md|json|csv|ts|tsx|js|jsx)$/i.test(file.name);

    if (isText) {
      const text = await file.text();
      setAttachment({
        name: file.name,
        mediaType: file.type || "text/plain",
        textContent: text.slice(0, 18000),
      });
      return;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Failed to read file."));
      reader.readAsDataURL(file);
    });
    const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
    setAttachment({
      name: file.name,
      mediaType: file.type || "application/octet-stream",
      dataBase64: base64,
    });
  }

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
    <div className="relative flex flex-col h-[calc(100dvh-11rem)] md:h-[calc(100dvh-8.75rem)] overflow-hidden gap-3">
      {/* Salon Top Control Plinth */}
      <div className="bg-white border border-[#D6D3CD] rounded-2xl px-3.5 py-2.5 shadow-[0_2px_12px_-4px_rgba(11,28,48,0.05)] flex flex-wrap items-center justify-between gap-2">
        {/* Workspace Toggle */}
        <div className="inline-flex rounded-full bg-[#F3F2EF] p-1 border border-[#D6D3CD]">
          <button
            type="button"
            onClick={() => setWorkspace("personal")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              workspace === "personal"
                ? "bg-[#A04E32] text-white shadow-xs"
                : "text-[#4A4945] hover:text-[#18181B]"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            <span>Personal</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspace("business")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              workspace === "business"
                ? "bg-[#18181B] text-white shadow-xs"
                : "text-[#4A4945] hover:text-[#18181B]"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Business</span>
          </button>
        </div>

        {/* Provider + Language + Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isOwner ? (
<div className="inline-flex rounded-full bg-[#F3F2EF] p-1 border border-[#D6D3CD]">
            <button
              type="button"
              onClick={() => setProvider("auto")}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                provider === "auto"
                  ? "bg-white text-[#18181B] shadow-xs"
                  : "text-[#6B6963] hover:text-[#18181B]"
              }`}
            >
              Auto
            </button>
            {displayedProviders.map((p) => {
              const enabled = availableProviders.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  disabled={!enabled}
                  onClick={() => setProvider(p)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    provider === p
                      ? "bg-white text-[#18181B] shadow-xs"
                      : "text-[#6B6963] hover:text-[#18181B]"
                  } disabled:opacity-40`}
                >
                  {providerLabels[p]}
                </button>
              );
            })}
          </div>
) : null}

          {isOwner ? (
<div className="inline-flex rounded-full bg-[#F3F2EF] p-1 border border-[#D6D3CD]">
            {(
              [
                { code: "auto", label: "Auto" },
                { code: "fast", label: "Fast" },
                { code: "reasoning", label: "Deep" },
              ] as const
            ).map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => setBrainTier(t.code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  brainTier === t.code
                    ? "bg-white text-[#18181B] shadow-xs"
                    : "text-[#6B6963] hover:text-[#18181B]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
) : null}

          <div className="inline-flex rounded-full bg-[#F3F2EF] p-1 border border-[#D6D3CD]">
            {(
              [
                { code: "gu", label: "GU" },
                { code: "hi", label: "HI" },
                { code: "en", label: "EN" },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLanguage(item.code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  language === item.code
                    ? "bg-[#F5ECE8] text-[#884028]"
                    : "text-[#6B6963] hover:text-[#18181B]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tokenInfo && (
            <span
              className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-sans tabular-nums ${
                tokenInfo.warning80
                  ? "bg-[#F8F2E4] border-[#A04E32]/40 text-[#7A5610]"
                  : "bg-[#F3F2EF] border-[#D6D3CD] text-[#4A4945]"
              }`}
            >
              {Math.round((tokenInfo.usedToday / tokenInfo.limit) * 100)}% quota
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) stopSpeaking();
            }}
            aria-label="Toggle auto speak"
            className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition ${
              autoSpeak
                ? "bg-[#F5ECE8] border-[#884028]/30 text-[#884028]"
                : "bg-white border-[#D6D3CD] text-[#4A4945]"
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={openHistoryDrawer}
            aria-label="Conversation history"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-[#D6D3CD] text-xs font-medium text-[#18181B] hover:bg-[#F3F2EF]"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Archive</span>
          </button>

          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F5ECE8] text-[#884028] text-xs font-medium hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Notices */}
      {fallbackNotice && (
        <div className="px-4 py-2 rounded-2xl bg-[#F8F2E4] border border-[#A04E32]/40 text-xs text-[#7A5610]">
          {fallbackNotice}
        </div>
      )}
      {error && (
        <div className="px-4 py-2 rounded-2xl bg-[#F9ECEC] border border-[#9E2A2B]/30 text-xs text-[#9E2A2B]">
          {error}
        </div>
      )}

      {/* Salon Message Canvas */}
      <div className="flex-1 overflow-y-auto px-1 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6">
            

            <h1 className="font-display text-3xl md:text-4xl font-medium text-[#18181B] tracking-tight mb-2">
              {getSalonGreeting()}
            </h1>
            <p className="text-sm text-[#6B6963] max-w-md mb-6">
              Workspace-isolated intelligence in Gujarati, Hindi, or English.
            </p>

            <div className="w-full max-w-2xl flex flex-wrap gap-2 pb-2 px-1 justify-center">
              {quickPrompts[language].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendText(q)}
                  className="max-w-full px-3.5 py-2 rounded-full bg-white hover:bg-[#F5ECE8] border border-[#D6D3CD] text-xs font-medium text-[#884028] shadow-xs transition-colors text-center leading-snug"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4 pb-2">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] md:max-w-[75%] rounded-[22px] rounded-br-md bg-[#18181B] text-white px-5 py-3.5 shadow-[0_6px_20px_-6px_rgba(11,28,48,0.2)] text-sm leading-relaxed whitespace-pre-wrap">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex justify-start">
                  <article className="w-full md:max-w-[88%] rounded-[24px] rounded-bl-md bg-white border border-[#D6D3CD] p-5 shadow-[0_6px_24px_-8px_rgba(11,28,48,0.06)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F5ECE8] text-[#884028]">
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-[#18181B]">
                          SAMIRA
                        </span>
                        <span className="text-[11px] text-[#7A5610] bg-[#F8F2E4] border border-[#A04E32]/30 px-2 py-0.5 rounded-full">
                          · {activeAgent ?? "Verified"}{usedTier || usedProviderLabel ? ` (${[usedTier, usedProviderLabel].filter(Boolean).join(" · ")})` : ""}
                        </span>
                      </div>
                    </div>

                    <div className="text-[15px] leading-relaxed text-[#18181B] whitespace-pre-wrap">
                      {m.content || (streaming ? "Thinking..." : "")}
                    </div>

                    {m.content && (
                      <div className="pt-2 border-t border-[#D6D3CD]/70 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakText(m.content, language)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F2EF] hover:bg-[#F5ECE8] text-[11px] font-medium text-[#884028] transition-colors"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Speak</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyMessageText(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F2EF] hover:bg-[#F5ECE8] text-[11px] font-medium text-[#18181B] transition-colors"
                        >
                          {copiedMessageId === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#2C5E44]" />
                              <span className="text-[#2C5E44]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveMessageAsTask(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F2EF] hover:bg-[#F5ECE8] text-[11px] font-medium text-[#18181B] transition-colors"
                        >
                          {savedTaskId === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#15803D]" />
                              <span className="text-[#15803D]">Task Saved</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" />
                              <span>Task</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </article>
                </div>
              )
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {attachment && (
        <div className="max-w-3xl w-full mx-auto flex items-center justify-between px-4 py-1.5 rounded-full bg-[#F5ECE8] border border-[#884028]/20 text-xs text-[#884028]">
          <span className="truncate font-medium">📎 {attachment.name}</span>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Remove attachment"
            className="ml-2 hover:text-[#9E2A2B]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Composer Card */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 max-w-3xl w-full mx-auto bg-white border border-[#D6D3CD] focus-within:border-[#A04E32] rounded-2xl p-3 shadow-[0_8px_24px_-8px_rgba(24,24,27,0.10)] flex flex-col gap-2 transition-colors"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendText(input);
            }
          }}
          placeholder="Ask Samira anything..."
          className="w-full bg-transparent px-1 py-1 text-sm leading-relaxed text-[#18181B] placeholder:text-[#6B6963] focus:outline-none resize-none min-h-[28px] max-h-[160px]"
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECEAE5]">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.json,.csv,.ts,.tsx,.js,.png,.jpg,.jpeg,.webp"
            onChange={(e) => void handleFileSelect(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach PDF, document, or image"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F3F2EF] text-[#4A4945] hover:text-[#884028] transition-colors shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? "Stop voice recording" : "Start voice input (uses microphone)"}
          aria-pressed={listening}
          title={listening ? "Stop voice recording" : "Microphone access is used only while recording"}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0 ${
              listening
                ? "bg-[#F9ECEC] text-[#9E2A2B]"
                : "bg-[#F3F2EF] text-[#4A4945] hover:text-[#18181B]"
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[#18181B] hover:bg-[#A04E32] disabled:opacity-40 text-white text-xs font-medium transition-colors shrink-0"
          >
            <span>{streaming ? "..." : "Ask"}</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
      <p className="text-center text-[11px] text-[#6B6963] mt-1.5">
        Text Docs up to 25 MB · PDF &amp; Images up to 3 MB
      </p>

      {/* Archive / History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#18181B]/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white h-full border-l border-[#D6D3CD] p-5 flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#D6D3CD]">
              <div>
                <h2 className="font-display text-lg font-medium text-[#18181B]">
                  Conversation Archive
                </h2>
                <Link
                  href="/dashboard/history"
                  className="text-[11px] font-medium text-[#A04E32] hover:underline"
                >
                  Open full History page →
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F3F2EF] flex items-center justify-center text-[#18181B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {loadingHistory ? (
                <p className="text-xs text-[#6B6963]">Loading archive...</p>
              ) : historyList.length === 0 ? (
                <p className="text-xs text-[#6B6963]">No saved conversations yet.</p>
              ) : (
                historyList.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-[#D6D3CD] hover:bg-[#F3F2EF]/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => void loadConversation(c.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-xs font-medium text-[#18181B] truncate">
                        {c.title}
                      </p>
                      <p className="text-[11px] text-[#6B6963] capitalize">
                        {c.workspaceType} · {c.language.toUpperCase()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteConversation(c.id)}
                      aria-label="Delete conversation"
                      className="p-1.5 rounded-full text-[#6B6963] hover:text-[#9E2A2B] hover:bg-[#F9ECEC]/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
