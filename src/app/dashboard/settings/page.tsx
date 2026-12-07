"use client";

import { useEffect, useState } from "react";
import { Check, Cpu, Globe, KeyRound, Save, User, Volume2 } from "lucide-react";
import {
  ErrorBanner,
  PageHeader,
  StatusBadge,
  SurfaceCard,
} from "@/components/ui/LuxuryPrimitives";
import { speakText } from "@/lib/voice/engine";

interface AiStatusData {
  providers: string[];
  defaultProvider: string;
  usedToday: number;
  limit: number;
  remaining: number;
  warning80: boolean;
  breakdown?: Array<{
    provider: string;
    model: string;
    totalTokens: number;
    requests: number;
  }>;
  integrations?: {
    cloudflareConfigured: boolean;
    googleConfigured: boolean;
    groqConfigured: boolean;
    openaiConfigured: boolean;
    githubConfigured: boolean;
    databaseConfigured: boolean;
  };
}

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [preferredLanguage, setPreferredLanguage] = useState<"gu" | "hi" | "en">("gu");
  const [aiStatus, setAiStatus] = useState<AiStatusData | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [settingsRes, aiRes] = await Promise.all([
          fetch("/api/settings", { cache: "no-store" }),
          fetch("/api/ai/status", { cache: "no-store" }),
        ]);
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          if (active && data.user) {
            setName(data.user.name ?? "");
            setEmail(data.user.email ?? "");
            setRole(data.user.role ?? "user");
            setPreferredLanguage(data.user.preferredLanguage ?? "gu");
          }
        }
        if (aiRes.ok) {
          const aiData = (await aiRes.json()) as AiStatusData;
          if (active) setAiStatus(aiData);
        }
      } catch {
        if (active) setError("Failed to load settings.");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), preferredLanguage }),
      });
      if (!res.ok) throw new Error("Failed to save settings.");
      setSavedMsg("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System & Configuration"
        title="Settings & Integrations"
        description="Manage your account profile, language & voice defaults, AI provider quotas, and live integration status."
      />

      {error ? <ErrorBanner message={error} /> : null}
      {savedMsg ? (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#047857] inline-flex items-center gap-1.5">
          <Check className="h-4 w-4" />
          <span>{savedMsg}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Account & Voice Settings */}
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <User className="h-4 w-4 text-[#0051DF]" />
            <h2 className="text-sm font-semibold text-[#0B1C30]">
              Account &amp; Voice Settings
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 py-2 text-sm text-[#0B1C30] outline-none focus:border-[#0051DF]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-2 text-xs text-[#64748B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Role
                </label>
                <input
                  type="text"
                  disabled
                  value={role}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-2 text-xs text-[#64748B] capitalize"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Default Language &amp; Voice Locale
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={preferredLanguage}
                  onChange={(e) =>
                    setPreferredLanguage(e.target.value as "gu" | "hi" | "en")
                  }
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 py-2 text-xs text-[#0B1C30]"
                >
                  <option value="gu">Gujarati (ગુજરાતી · gu-IN)</option>
                  <option value="hi">Hindi (हिन्दी · hi-IN)</option>
                  <option value="en">English (en-IN)</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      preferredLanguage === "gu"
                        ? "નમસ્તે શિવમ, હું સમીરા છું."
                        : preferredLanguage === "hi"
                        ? "नमस्ते शिवम, मैं समीरा हूँ।"
                        : "Hello Shivam, I am Samira.",
                      preferredLanguage
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#0051DF] px-3 py-2 text-xs font-medium text-[#0B1C30]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#0051DF]" />
                  <span>Test Voice</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0051DF] hover:bg-[#0044BD] text-white px-4 py-2 text-xs font-medium disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? "Saving..." : "Save Account Settings"}</span>
            </button>
          </form>
        </SurfaceCard>

        {/* AI Provider Settings & Quota */}
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#0051DF]" />
              <h2 className="text-sm font-semibold text-[#0B1C30]">
                AI Provider &amp; Quota Settings
              </h2>
            </div>
            <StatusBadge variant="gold">
              Default: {aiStatus?.defaultProvider ?? "—"}
            </StatusBadge>
          </div>

          {aiStatus ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] p-3 flex items-center justify-between">
                <span className="text-xs text-[#475569]">Daily Hard Quota (IST)</span>
                <span className="font-sans tabular-nums text-xs font-semibold text-[#0B1C30]">
                  {aiStatus.usedToday.toLocaleString()} /{" "}
                  {aiStatus.limit.toLocaleString()}
                </span>
              </div>

              <div>
                <p className="text-xs font-medium text-[#475569] mb-1.5">
                  Usage Breakdown Today
                </p>
                {aiStatus.breakdown && aiStatus.breakdown.length > 0 ? (
                  <div className="space-y-1.5">
                    {aiStatus.breakdown.map((row, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <span className="font-sans tabular-nums text-[#0B1C30] truncate">
                          {row.provider} · {row.model}
                        </span>
                        <span className="font-sans tabular-nums text-[#0051DF] shrink-0">
                          {row.totalTokens.toLocaleString()} tok ({row.requests}x)
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">No AI requests recorded today.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="h-24 rounded-lg bg-[#F8FAFD] animate-pulse" />
          )}
        </SurfaceCard>
      </div>

      {/* Honest Integrations Status */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
          <Globe className="h-4 w-4 text-[#C9A24B]" />
          <h2 className="text-sm font-semibold text-[#0B1C30]">
            Integrations &amp; Credentials Status
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              name: "Neon PostgreSQL (pgvector)",
              configured: aiStatus?.integrations?.databaseConfigured ?? false,
              detail: "DATABASE_URL",
            },
            {
              name: "Cloudflare Workers AI & Whisper",
              configured: aiStatus?.integrations?.cloudflareConfigured ?? false,
              detail: "CLOUDFLARE_ACCOUNT_ID + TOKEN",
            },
            {
              name: "Google Gemini",
              configured: aiStatus?.integrations?.googleConfigured ?? false,
              detail: "GOOGLE_GENERATIVE_AI_API_KEY",
            },
            {
              name: "Groq LLM",
              configured: aiStatus?.integrations?.groqConfigured ?? false,
              detail: "GROQ_API_KEY",
            },
            {
              name: "OpenAI",
              configured: aiStatus?.integrations?.openaiConfigured ?? false,
              detail: "OPENAI_API_KEY",
            },
            {
              name: "GitHub Repository Sync",
              configured: aiStatus?.integrations?.githubConfigured ?? false,
              detail: "GITHUB_TOKEN (unconfigured = public repos only)",
            },
          ].map((item) => (
            <div
              key={item.name}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] p-3.5 flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0B1C30]">
                  {item.name}
                </p>
                <p className="text-[11px] font-sans tabular-nums text-[#64748B] mt-0.5 truncate">
                  {item.detail}
                </p>
              </div>
              <StatusBadge variant={item.configured ? "success" : "warning"}>
                <KeyRound className="h-3 w-3" />
                {item.configured ? "Configured" : "Unconfigured"}
              </StatusBadge>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}
