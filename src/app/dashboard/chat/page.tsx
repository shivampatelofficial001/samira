"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Briefcase,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  User,
  Volume2,
  VolumeX,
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
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  function startNewChat() {
    stopSpeaking();
    setConversationId(undefined);
    setMessages([]);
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
    <div className="flex flex-col h-[calc(100dvh-13.5rem)] md:h-[calc(100vh-5rem)] bg-white rounded-2xl ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
      {/* Top Controls Bar */}
      <div className="px-3.5 py-2.5 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="inline-flex rounded-xl bg-neutral-100 p-1">
          <button
            type="button"
            onClick={() => setWorkspace("personal")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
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
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              workspace === "business"
                ? "bg-white text-neutral-950 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <Briefcase className="h-3 w-3" />
            <span>Business</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-neutral-100 p-1">
            {displayedProviders.map((p) => {
              const enabled = availableProviders.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  disabled={!enabled}
                  onClick={() => setProvider(p)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    provider === p
                      ? "bg-white text-neutral-950 shadow-sm"
                      : "text-neutral-500 hover:text-neutral-900"
                  } disabled:opacity-40`}
                >
                  {providerLabels[p]}
                </button>
              );
            })}
          </div>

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
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  language === item.code
                    ? "bg-white text-neutral-950 shadow-sm"
                    : "text-neutral-500 hover:text-neutral-900"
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
                ? "border-neutral-900 bg-neutral-950 text-white"
                : "border-neutral-200 bg-white text-neutral-600"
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
            onClick={startNewChat}
            aria-label="New conversation"
            className="h-7 w-7 rounded-lg border border-neutral-200 bg-white flex items-center justify-center text-neutral-600 hover:text-neutral-950"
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
              : "bg-neutral-50/80 border-neutral-100 text-neutral-500"
          }`}
        >
          <span>
            {availableProviders.length === 0
              ? "No AI API key configured in .env.local"
              : `${activeAgent ? `${activeAgent} • ` : ""}${modelLabels[provider]}`}
          </span>
          <span className="font-mono tabular-nums">
            {tokenInfo.usedToday.toLocaleString()} /{" "}
            {tokenInfo.limit.toLocaleString()}
          </span>
        </div>
      )}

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
                  onClick={() => void sendText(prompt)}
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
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-neutral-950 text-white shadow-sm"
                    : "bg-white text-neutral-900 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                }`}
              >
                {m.content || (streaming ? "..." : "")}
                {m.role === "assistant" && m.content && !streaming && (
                  <button
                    type="button"
                    onClick={() => speakText(m.content, language)}
                    aria-label="Speak response"
                    className="ml-2 inline-flex align-middle text-neutral-400 hover:text-neutral-800"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Floating Composer */}
      <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-neutral-100">
        <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-[#FAFBFD] px-3 py-1.5 focus-within:border-neutral-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-neutral-900/5 transition">
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label="Voice input"
            className={`h-8 w-8 rounded-xl flex items-center justify-center transition shrink-0 ${
              listening
                ? "bg-rose-600 text-white"
                : "text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900"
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
            className="flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-neutral-400 disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="h-8 w-8 rounded-xl bg-neutral-950 text-white flex items-center justify-center hover:bg-neutral-800 disabled:opacity-40 transition shrink-0"
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
