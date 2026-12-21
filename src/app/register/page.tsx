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
    <main className="min-h-dvh bg-[#F3F2EF] text-[#18181B] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm bg-[#FFFFFF] border border-[#BDB9B0] rounded-lg p-7 shadow-[var(--shadow-elevated)] space-y-6">
        <div className="space-y-3">
          <SamiraLogo />
          <div className="pt-1 border-t border-[#E4E1DB]">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18181B]">
              Create account
            </h1>
            <p className="mt-1 text-xs text-[#6B6963]">
              Invite-only access for Alphabet Infosystems workspaces.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4A4945] mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shivam Patel"
              className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B] placeholder:text-[#6B6963] outline-none focus:border-[#A04E32] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4945] mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B] placeholder:text-[#6B6963] outline-none focus:border-[#A04E32] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4945] mb-1.5">
              Password (min 12 chars)
            </label>
            <input
              type="password"
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 12 characters"
              className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B] placeholder:text-[#6B6963] outline-none focus:border-[#A04E32] transition-colors"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[#9E2A2B] bg-[#F9ECEC] border border-[#E4C3C3] rounded-md px-3 py-2"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-[#A04E32] hover:bg-[#884028] text-[#FFFFFF] py-2.5 text-sm font-medium disabled:bg-[#E8E6E1] disabled:text-[#96938C] disabled:border disabled:border-[#D9D6D0] transition-colors"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="text-center text-xs text-[#6B6963]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-[#A04E32] hover:text-[#884028] font-medium hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
