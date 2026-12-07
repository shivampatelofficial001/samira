"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      setLoading(false);
      setError(data?.error ?? "Registration failed.");
      return;
    }

    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#F4F2F9] text-[#0B1C30] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm bg-white border border-[#E4E0EE] rounded-[28px] p-7 shadow-[0_14px_36px_-10px_rgba(11,28,48,0.08)]">
        <div className="mb-6 text-center space-y-3">
          <div className="flex justify-center">
            <SamiraLogo className="h-12 w-auto" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E8] border border-[#C9A24B]/35 px-3 py-0.5 text-[11px] font-medium text-[#795902]">
              SAMIRA OS
            </span>
            <h1 className="font-display text-2xl font-medium tracking-tight text-[#0B1C30] mt-2">
              Create your account
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4A5568] mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shivam Patel"
              className="w-full rounded-2xl border border-[#E4E0EE] bg-[#F4F2F9]/50 px-3.5 py-2.5 text-sm text-[#0B1C30] outline-none focus:border-[#0051DF] focus:bg-white transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A5568] mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="shivam@example.com"
              className="w-full rounded-2xl border border-[#E4E0EE] bg-[#F4F2F9]/50 px-3.5 py-2.5 text-sm text-[#0B1C30] outline-none focus:border-[#0051DF] focus:bg-white transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A5568] mb-1.5">
              Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-2xl border border-[#E4E0EE] bg-[#F4F2F9]/50 px-3.5 py-2.5 text-sm text-[#0B1C30] outline-none focus:border-[#0051DF] focus:bg-white transition-colors"
            />
          </div>

          {error && (
            <p className="text-xs text-[#BA1A1A] bg-[#FFDAD6] border border-[#BA1A1A]/30 rounded-2xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0B1C30] hover:bg-[#0051DF] text-white py-3 text-sm font-medium disabled:opacity-50 transition-colors"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#64748B]">
          Already have an account?{" "}
          <Link href="/login" className="text-[#3B2878] font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
