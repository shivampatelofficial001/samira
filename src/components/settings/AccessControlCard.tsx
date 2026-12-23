"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, UserPlus, Trash2 } from "lucide-react";

interface AccessState {
  openRegistration: boolean;
  invitedEmails: Array<{ email: string; createdAt: string }>;
  envAllowlist: string[];
}

export function AccessControlCard() {
  const [state, setState] = useState<AccessState | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/settings/access");
    if (!res.ok) return;
    setState(await res.json());
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggleOpen() {
    if (!state || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/access", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openRegistration: !state.openRegistration }),
      });
      if (!res.ok) throw new Error("Failed to update setting.");
      setState(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function addEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add email.");
      setState(data);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add email.");
    } finally {
      setBusy(false);
    }
  }

  async function removeEmail(target: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/access", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: target }),
      });
      if (!res.ok) throw new Error("Could not remove email.");
      setState(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-[#FAF9F7] border border-[#E5E3DC] rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#A04E32]" />
          <h2 className="text-base font-semibold text-[#18181B]">
            User Access &amp; Invites
          </h2>
        </div>
        <button
          type="button"
          disabled={!state || busy}
          onClick={toggleOpen}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
            state?.openRegistration
              ? "bg-[#EBF2EE] text-[#2C5E44]"
              : "bg-[#F3F2EF] text-[#4A4945]"
          }`}
        >
          {state?.openRegistration ? "Open Registration: ON" : "Invite-Only: ON"}
        </button>
      </div>

      <p className="text-xs text-[#6B6963]">
        Allow anyone to register as a standard user when ON, or restrict signups to invited emails below when OFF.
      </p>

      <form onSubmit={addEmail} className="flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com"
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#E5E3DC] text-sm text-[#18181B] focus:outline-none focus:border-[#A04E32]"
        />
        <button
          type="submit"
          disabled={busy || !email.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A04E32] hover:bg-[#884028] disabled:opacity-50 text-white text-xs font-medium shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Invite
        </button>
      </form>

      {error ? <p className="text-xs text-[#9E2A2B]">{error}</p> : null}

      <div className="space-y-2">
        {(state?.invitedEmails ?? []).map((item) => (
          <div
            key={item.email}
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F3F2EF] text-sm text-[#18181B]"
          >
            <span className="truncate">{item.email}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => removeEmail(item.email)}
              aria-label={`Remove ${item.email}`}
              className="p-1 text-[#6B6963] hover:text-[#9E2A2B] shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {state && state.invitedEmails.length === 0 ? (
          <p className="text-xs text-[#6B6963]">No database invites added yet.</p>
        ) : null}
      </div>
    </section>
  );
}
