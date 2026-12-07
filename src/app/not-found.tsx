import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#F4F2F9] text-[#0B1C30] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#E4E0EE] rounded-[28px] p-8 shadow-[0_14px_36px_-10px_rgba(11,28,48,0.08)] text-center space-y-6">
        <div className="flex justify-center">
          <SamiraLogo className="h-12 w-auto" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF5E8] border border-[#C9A24B]/35 px-3.5 py-1 text-xs font-medium text-[#795902]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
          <span className="font-mono">404 · Route Not Found</span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B1C30]">
            We couldn&apos;t find that page
          </h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            This link may be outdated or moved inside SAMIRA OS. Return to your
            Overview or jump straight into the Spatial AI Salon.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Link
            href="/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1C30] hover:bg-[#0051DF] text-white py-3 px-5 text-sm font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Open Overview</span>
          </Link>
          <Link
            href="/dashboard/chat"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#E4E0EE] bg-[#F4F2F9]/70 hover:bg-[#EAE6F5] text-[#3B2878] py-3 px-5 text-sm font-medium transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask SAMIRA</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
