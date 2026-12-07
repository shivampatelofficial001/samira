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
      className="bg-white border border-[#E4E0EE] rounded-[24px] p-5 shadow-[0_8px_28px_-8px_rgba(11,28,48,0.06)] space-y-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#FAF5E8] border border-[#C9A24B]/35 text-[#795902]">
            <Sparkles className="w-4 h-4" />
          </span>
          <h2 className="font-display text-[20px] font-medium text-[#0B1C30]">
            Daily Briefing
          </h2>
        </div>

        <Link
          href={`/dashboard/chat?q=${encodeURIComponent(
            "Review my daily briefing and suggest my next 3 priorities."
          )}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#3B2878] hover:text-[#0051DF] transition-colors"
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
                  ? "bg-[#FFDAD6]/45 border-[#BA1A1A]/25"
                  : rec.severity === "attention"
                  ? "bg-[#FAF5E8]/80 border-[#C9A24B]/30"
                  : "bg-[#F4F2F9]/80 border-[#E4E0EE]"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#0B1C30]">{rec.title}</p>
                <p className="text-xs text-[#4A5568] mt-0.5">{rec.why}</p>
              </div>
              <Link
                href={rec.href}
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white border border-[#E4E0EE] px-3 py-1.5 text-xs font-medium text-[#3B2878] hover:bg-[#EAE6F5] transition-colors self-start sm:self-center"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-[#FAF5E8]/60 border border-[#C9A24B]/25 px-4 py-3 text-sm text-[#4A5568]">
          All clear across Personal and Alphabet Infosystems workspaces.
        </p>
      )}

      {focusDigest.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
            Priority Focus
          </p>
          <ul className="grid gap-1.5">
            {focusDigest.slice(0, 4).map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F2F9]/60 border border-[#E4E0EE] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#0B1C30] truncate">
                  {t.title}
                </span>
                <span className="shrink-0 rounded-full bg-white border border-[#E4E0EE] px-2 py-0.5 text-[10px] font-medium capitalize text-[#3B2878]">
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
