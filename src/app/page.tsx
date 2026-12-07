import Link from "next/link";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#F4F2F9] text-[#0B1C30] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#E4E0EE] rounded-[28px] p-8 shadow-[0_14px_36px_-10px_rgba(11,28,48,0.08)] text-center space-y-6">
        <div className="flex justify-center">
          <SamiraLogo className="h-14 w-auto" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF5E8] border border-[#C9A24B]/35 px-3.5 py-1 text-xs font-medium text-[#795902]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
          <span>SAMIRA OS · v2.0</span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0B1C30]">
            Personal &amp; Business AI Operating System
          </h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Unified spatial command center for Shivam Patel &amp; Alphabet Infosystems.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Link
            href="/dashboard"
            className="flex-1 rounded-full bg-[#0B1C30] hover:bg-[#0051DF] text-white py-3 px-5 text-sm font-medium transition-colors"
          >
            Open Command Center
          </Link>
          <Link
            href="/login"
            className="flex-1 rounded-full border border-[#E4E0EE] bg-[#F4F2F9]/60 hover:bg-[#EAE6F5] text-[#3B2878] py-3 px-5 text-sm font-medium transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
