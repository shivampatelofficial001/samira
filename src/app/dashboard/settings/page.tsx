"use client";

import { useEffect, useState } from "react";
import { Check, Settings } from "lucide-react";

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [preferredLanguage, setPreferredLanguage] = useState<"gu" | "hi" | "en">("gu");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setName(data.user.name ?? "");
          setEmail(data.user.email ?? "");
          setRole(data.user.role ?? "user");
          setPreferredLanguage(data.user.preferredLanguage ?? "gu");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, preferredLanguage }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "Failed to save settings.");
      }
      setSavedMsg("Settings saved and logged to Audit Trail.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#434655]/70">
          <Settings className="h-3.5 w-3.5 text-[#0051DF]" /> System Settings
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1C30] mt-1">
          Account &amp; Language Preferences
        </h1>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-6 text-xs text-[#434655]/70 border border-[#C3C6D7]">
          Loading profile...
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl p-6 border border-[#C3C6D7] shadow-[0_2px_12px_rgba(11,28,48,0.04)] space-y-4 max-w-xl"
        >
          <div>
            <label className="block text-xs font-semibold text-[#434655] mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#C3C6D7] bg-[#F2F3FF] px-3.5 py-2 text-sm text-[#0B1C30] outline-none focus:border-[#0051DF] focus:bg-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#434655] mb-1">
                Email
              </label>
              <input
                type="text"
                disabled
                value={email}
                className="w-full rounded-xl border border-[#C3C6D7]/60 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#434655] mb-1">
                Access Role
              </label>
              <input
                type="text"
                disabled
                value={role.toUpperCase()}
                className="w-full rounded-xl border border-[#C3C6D7]/60 bg-zinc-50 px-3.5 py-2 text-sm font-mono text-zinc-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#434655] mb-1.5">
              Default Samira Language
            </label>
            <div className="inline-flex rounded-xl bg-[#EFF0FF] p-1 border border-[#C3C6D7]">
              {(
                [
                  { code: "gu", label: "ગુજરાતી" },
                  { code: "hi", label: "हिन्दी" },
                  { code: "en", label: "English" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setPreferredLanguage(lang.code)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    preferredLanguage === lang.code
                      ? "bg-[#0051DF] text-white shadow-sm"
                      : "text-[#434655]/70 hover:text-[#0B1C30]"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-[#DC2626]">{error}</p>}
          {savedMsg && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <Check className="h-3.5 w-3.5" />
              {savedMsg}
            </p>
          )}

          <div className="pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#0051DF] text-white px-4 py-2.5 text-xs font-semibold hover:bg-[#434655] disabled:opacity-50 transition"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
