import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import type { ProactiveRecommendation } from "@/lib/proactive/briefing";

interface FocusTaskItem {
  id: string;
  title: string;
  priority: string;
  workspaceType: string;
  status: string;
}

interface DailyBriefingCardProps {
  focusDigest: FocusTaskItem[];
  recommendations: ProactiveRecommendation[];
}

export function DailyBriefingCard({
  focusDigest,
  recommendations,
}: DailyBriefingCardProps) {
  return (
    <section
      aria-label="Daily Briefing"
      className="bg-white border border-[#D6D3CD] rounded-[24px] p-5 shadow-[0_8px_28px_-8px_rgba(11,28,48,0.06)] space-y-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#F8F2E4] border border-[#A04E32]/35 text-[#7A5610]">
            <Sparkles className="w-4 h-4" />
          </span>
          <h2 className="font-display text-[20px] font-medium text-[#18181B]">
            Daily Briefing
          </h2>
        </div>

        <Link
          href={`/dashboard/chat?q=${encodeURIComponent(
            "Review my daily briefing and suggest my next 3 priorities."
          )}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#884028] hover:text-[#A04E32] transition-colors"
        >
          <span>Discuss in Salon</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      {recommendations.length > 0 ? (
        <div className="grid gap-2.5">
          {recommendations.slice(0, 3).map((rec) => (
            <div
              key={rec.id}
              className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                rec.severity === "urgent"
                  ? "bg-[#F9ECEC]/45 border-[#9E2A2B]/25"
                  : rec.severity === "attention"
                  ? "bg-[#F8F2E4]/80 border-[#A04E32]/30"
                  : "bg-[#F3F2EF]/80 border-[#D6D3CD]"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#18181B]">{rec.title}</p>
                <p className="text-xs text-[#4A4945] mt-0.5">{rec.why}</p>
              </div>
              <Link
                href={rec.href}
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white border border-[#D6D3CD] px-3 py-1.5 text-xs font-medium text-[#884028] hover:bg-[#F5ECE8] transition-colors self-start sm:self-center"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-[#F8F2E4]/60 border border-[#A04E32]/25 px-4 py-3 text-sm text-[#4A4945]">
          All clear across Personal and Alphabet Infosystems workspaces.
        </p>
      )}

      {focusDigest.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-xs font-medium uppercase tracking-wider text-[#6B6963]">
            Priority Focus
          </p>
          <ul className="grid gap-1.5">
            {focusDigest.slice(0, 4).map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F2EF]/60 border border-[#D6D3CD] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#18181B] truncate">
                  {t.title}
                </span>
                <span className="shrink-0 rounded-full bg-white border border-[#D6D3CD] px-2 py-0.5 text-[10px] font-medium capitalize text-[#884028]">
                  {t.workspaceType} · {t.priority}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
