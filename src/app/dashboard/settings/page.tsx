"use client";

import { AccessControlCard } from "@/components/settings/AccessControlCard";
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
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const isOwner = role === "owner";

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwError(null);
    if (newPassword.length < 12) {
      setPwError("New password must be at least 12 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwError(data?.error ?? "Could not update password.");
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPwMsg("Password updated successfully.");
      }
    } finally {
      setPwSaving(false);
    }
  }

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
          <div className="flex items-center gap-2 border-b border-[#D6D3CD] pb-3">
            <User className="h-4 w-4 text-[#A04E32]" />
            <h2 className="text-sm font-semibold text-[#18181B]">
              Account &amp; Voice Settings
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#4A4945] mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#BDB9B0] bg-[#ECEAE5] px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#A04E32]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A4945] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="w-full rounded-lg border border-[#D6D3CD] bg-[#F1F5F9] px-3 py-2 text-xs text-[#6B6963]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4945] mb-1">
                  Role
                </label>
                <input
                  type="text"
                  disabled
                  value={role}
                  className="w-full rounded-lg border border-[#D6D3CD] bg-[#F1F5F9] px-3 py-2 text-xs text-[#6B6963] capitalize"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A4945] mb-1">
                Default Language &amp; Voice Locale
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={preferredLanguage}
                  onChange={(e) =>
                    setPreferredLanguage(e.target.value as "gu" | "hi" | "en")
                  }
                  className="flex-1 rounded-lg border border-[#BDB9B0] bg-[#ECEAE5] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="gu">Gujarati (gu-IN)</option>
                  <option value="hi">Hindi (hi-IN)</option>
                  <option value="en">English (en-IN)</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      "Hello Shivam, I am Samira. Voice output is active.",
                      preferredLanguage
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CD] bg-white hover:border-[#A04E32] px-3 py-2 text-xs font-medium text-[#18181B]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#A04E32]" />
                  <span>Test Voice</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A04E32] hover:bg-[#884028] text-white px-4 py-2 text-xs font-medium disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? "Saving..." : "Save Account Settings"}</span>
            </button>
          </form>
        </SurfaceCard>

        {/* Password & Security (All Users) */}
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#D6D3CD] pb-3">
            <KeyRound className="h-4 w-4 text-[#A04E32]" />
            <h2 className="text-sm font-semibold text-[#18181B]">
              Password &amp; Security
            </h2>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#4A4945] mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#A04E32]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4945] mb-1">
                New Password (min 12 characters)
              </label>
              <input
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#A04E32]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4945] mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#A04E32]"
              />
            </div>

            {pwError && (
              <p className="text-xs text-[#9E2A2B] bg-[#F9ECEC] border border-[#E4C3C3] rounded-md px-3 py-2">
                {pwError}
              </p>
            )}
            {pwMsg && (
              <p className="text-xs text-[#2C5E44] bg-[#EBF2EE] border border-[#C6DACF] rounded-md px-3 py-2">
                {pwMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] hover:bg-[#A04E32] disabled:opacity-50 px-4 py-2 text-xs font-medium text-white transition-colors"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{pwSaving ? "Updating..." : "Update Password"}</span>
            </button>
          </form>
        </SurfaceCard>

        {/* AI Provider Settings & Quota (Owner Only) */}
        {isOwner && (
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D6D3CD] pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#A04E32]" />
              <h2 className="text-sm font-semibold text-[#18181B]">
                AI Provider &amp; Quota Settings
              </h2>
            </div>
            <StatusBadge variant="gold">
              Default: {aiStatus?.defaultProvider ?? "—"}
            </StatusBadge>
          </div>

          {aiStatus ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#D6D3CD] bg-[#ECEAE5] p-3 flex items-center justify-between">
                <span className="text-xs text-[#4A4945]">Daily Hard Quota (IST)</span>
                <span className="font-sans tabular-nums text-xs font-semibold text-[#18181B]">
                  {aiStatus.usedToday.toLocaleString()} /{" "}
                  {aiStatus.limit.toLocaleString()}
                </span>
              </div>

              <div>
                <p className="text-xs font-medium text-[#4A4945] mb-1.5">
                  Usage Breakdown Today
                </p>
                {aiStatus.breakdown && aiStatus.breakdown.length > 0 ? (
                  <div className="space-y-1.5">
                    {aiStatus.breakdown.map((row, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[#D6D3CD] bg-[#ECEAE5] px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <span className="font-sans tabular-nums text-[#18181B] truncate">
                          {row.provider} · {row.model}
                        </span>
                        <span className="font-sans tabular-nums text-[#A04E32] shrink-0">
                          {row.totalTokens.toLocaleString()} tok ({row.requests}x)
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B6963]">No AI requests recorded today.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="h-24 rounded-lg bg-[#ECEAE5] animate-pulse" />
          )}
        </SurfaceCard>
        )}
      </div>

      {/* Honest Integrations Status (Owner Only) */}
      {isOwner && (
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#D6D3CD] pb-3">
          <Globe className="h-4 w-4 text-[#A04E32]" />
          <h2 className="text-sm font-semibold text-[#18181B]">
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
              className="rounded-lg border border-[#D6D3CD] bg-[#ECEAE5] p-3.5 flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#18181B]">
                  {item.name}
                </p>
                <p className="text-[11px] font-sans tabular-nums text-[#6B6963] mt-0.5 truncate">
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
      )}
      {isOwner ? <AccessControlCard /> : null}
    </div>
  );
}
