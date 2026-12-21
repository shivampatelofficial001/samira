"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Lock, User } from "lucide-react";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);
    const submittedEmail = String(formData.get("email") ?? email).trim();
    const submittedPassword = String(formData.get("password") ?? password);

    if (!submittedEmail || !submittedPassword) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);
    const res = await signIn("credentials", {
      email: submittedEmail,
      password: submittedPassword,
      redirect: false,
    });
    setLoading(false);

    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm rounded-lg bg-[#FFFFFF] border border-[#BDB9B0] shadow-[var(--shadow-elevated)] p-7 space-y-6">
      <div className="space-y-3">
        <SamiraLogo />
        <div className="pt-1 border-t border-[#E4E1DB]">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18181B]">
            Sign in
          </h1>
          <p className="mt-1 text-xs text-[#6B6963]">
            Access your Samira intelligence workspace.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="floating_email"
            className="flex items-center gap-1.5 text-xs font-medium text-[#4A4945] mb-1.5"
          >
            <User className="w-3.5 h-3.5" />
            <span>Email Address</span>
          </label>
          <input
            type="email"
            id="floating_email"
            name="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B] placeholder:text-[#6B6963] outline-none focus:border-[#A04E32] transition-colors"
            required
          />
        </div>

        <div>
          <label
            htmlFor="floating_password"
            className="flex items-center gap-1.5 text-xs font-medium text-[#4A4945] mb-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Password</span>
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              id="floating_password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-md border border-[#D6D3CD] bg-[#ECEAE5] focus:bg-[#FFFFFF] pl-3 pr-10 py-2 text-sm text-[#18181B] placeholder:text-[#6B6963] outline-none focus:border-[#A04E32] transition-colors"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6B6963] hover:text-[#18181B]"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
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
          className="group w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#A04E32] hover:bg-[#884028] rounded-md text-[#FFFFFF] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#A04E32]/30 disabled:bg-[#E8E6E1] disabled:text-[#96938C] disabled:border disabled:border-[#D9D6D0] transition-colors"
        >
          <span>{loading ? "Signing In..." : "Sign In"}</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </form>

      <p className="text-center text-xs text-[#6B6963]">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-medium text-[#A04E32] hover:text-[#884028] hover:underline"
        >
          Create account
        </Link>
      </p>
    </div>
  );
}
