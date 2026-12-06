import Link from "next/link";
import { ArrowRight, Brain, ShieldCheck, Workflow } from "lucide-react";
import { SamiraLogo } from "@/components/shell/SamiraLogo";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#F8FAFD] text-[#0B1C30] flex flex-col justify-between px-4 sm:px-8 py-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <SamiraLogo className="h-9 w-auto" />
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-lg border border-[#E2E8F0] bg-white hover:border-[#0051DF]/40 px-4 py-2 text-xs font-medium text-[#0B1C30] transition"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-[#0051DF] hover:bg-[#0044BD] px-4 py-2 text-xs font-medium text-white transition"
          >
            Get started
          </Link>
        </div>
      </header>

      <section className="max-w-3xl w-full mx-auto py-16 space-y-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#E9D7A5] bg-[#FDF8EC] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A691E]">
          <span>Personal &amp; Business AI Operating System</span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#0B1C30] leading-[1.15]">
          Intelligent Clarity for{" "}
          <span className="text-[#0051DF]">Personal</span> &amp;{" "}
          <span>Alphabet Infosystems</span>
        </h1>

        <p className="text-base text-[#475569] max-w-2xl mx-auto leading-relaxed">
          Multilingual AI intelligence in Gujarati, Hindi, and English with strict
          workspace isolation, pgvector semantic memory, sequential workflows, and
          Action Guardian approval controls.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0051DF] hover:bg-[#0044BD] text-white px-5 py-2.5 text-sm font-medium transition"
          >
            <span>Open SAMIRA OS</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#0B1C30]/30 text-[#0B1C30] px-5 py-2.5 text-sm font-medium transition"
          >
            <span>Sign in to Workspace</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-10 text-left">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2">
            <Brain className="h-5 w-5 text-[#0051DF]" />
            <h2 className="text-sm font-semibold text-[#0B1C30]">
              Controlled Memory
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Workspace-isolated semantic memory with user review, approval, and
              pinning.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2">
            <ShieldCheck className="h-5 w-5 text-[#C9A24B]" />
            <h2 className="text-sm font-semibold text-[#0B1C30]">
              Action Guardian
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Atomic approval gates, risk classification, and full audit logging.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2">
            <Workflow className="h-5 w-5 text-[#0051DF]" />
            <h2 className="text-sm font-semibold text-[#0B1C30]">
              Workflow Engine
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Sequential step execution with retries, timeouts, and transparent
              failure recovery.
            </p>
          </div>
        </div>
      </section>

      <footer className="max-w-5xl w-full mx-auto border-t border-[#E2E8F0] pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
        <span>SAMIRA v2.0 · Alphabet Infosystems</span>
        <span>Private Workspace Architecture</span>
      </footer>
    </main>
  );
}
