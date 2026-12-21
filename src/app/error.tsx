"use client";

import Link from "next/link";
import { RotateCcw, Home } from "lucide-react";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-[#F3F2EF] text-[#18181B] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#D6D3CD] rounded-[28px] p-8 shadow-[0_14px_36px_-10px_rgba(11,28,48,0.08)] text-center space-y-6">
        <div className="flex justify-center">
          <SamiraLogo className="h-12 w-auto" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#F9ECEC] border border-[#9E2A2B]/30 px-3.5 py-1 text-xs font-medium text-[#9E2A2B]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#9E2A2B]" />
          <span>Runtime Recovery</span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#18181B]">
            Something interrupted this view
          </h1>
          <p className="text-sm text-[#6B6963] leading-relaxed">
            {error?.message || "An unexpected error occurred inside SAMIRA."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] hover:bg-[#A04E32] text-white py-3 px-5 text-sm font-medium transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <Link
            href="/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#D6D3CD] bg-[#F3F2EF]/70 hover:bg-[#F5ECE8] text-[#884028] py-3 px-5 text-sm font-medium transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Open Overview</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
