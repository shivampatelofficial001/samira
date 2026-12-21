import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#F3F2EF] text-[#18181B] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#D6D3CD] rounded-[28px] p-8 shadow-[0_14px_36px_-10px_rgba(11,28,48,0.08)] text-center space-y-6">
        <div className="flex justify-center">
          <SamiraLogo className="h-12 w-auto" />
        </div>

        <div className="relative py-2 space-y-2">
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-[112px] font-bold leading-none tracking-tighter text-[#884028]/[0.07]"
          >
            404
          </span>
          <h1 className="relative z-10 font-display text-3xl font-medium tracking-tight text-[#18181B]">
            We couldn&apos;t find that page
          </h1>
          <p className="relative z-10 text-sm text-[#6B6963] leading-relaxed">
            This link may be outdated or moved inside SAMIRA. Return to your
            Overview or jump straight into Chat.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Link
            href="/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] hover:bg-[#A04E32] text-white py-3 px-5 text-sm font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Open Overview</span>
          </Link>
          <Link
            href="/dashboard/chat"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#D6D3CD] bg-[#F3F2EF]/70 hover:bg-[#F5ECE8] text-[#884028] py-3 px-5 text-sm font-medium transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask SAMIRA</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
