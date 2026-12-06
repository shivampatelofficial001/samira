import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C9A24B] mb-1">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#0B1C30]">
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-[#475569] mt-1 max-w-2xl leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

export function SurfaceCard({
  children,
  className = "",
  tint = "default",
}: {
  children: ReactNode;
  className?: string;
  tint?: "default" | "lavender" | "navy";
}) {
  const tone =
    tint === "lavender"
      ? "bg-[#F4EEFF]/70 border-[#E2D9F3]"
      : tint === "navy"
      ? "bg-[#0B1C30] text-white border-[#1A3352]"
      : "bg-white border-[#E2E8F0]";

  return (
    <section
      className={`rounded-xl border shadow-[0_1px_3px_rgba(11,28,48,0.04)] ${tone} ${className}`}
    >
      {children}
    </section>
  );
}

export function StatusBadge({
  children,
  variant = "neutral",
}: {
  children: ReactNode;
  variant?: "neutral" | "blue" | "gold" | "success" | "warning" | "danger" | "lavender";
}) {
  const styles: Record<string, string> = {
    neutral: "bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]",
    blue: "bg-[#EFF4FF] text-[#0051DF] border-[#CFE0FF]",
    gold: "bg-[#FDF8EC] text-[#8A691E] border-[#E9D7A5]",
    success: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    warning: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    danger: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    lavender: "bg-[#F4EEFF] text-[#5B21B6] border-[#DDD6FE]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white/70 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4EEFF] text-[#0051DF]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#0B1C30]">{title}</h3>
      <p className="text-xs text-[#64748B] mt-1 max-w-sm mx-auto leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#B91C1C]"
    >
      {message}
    </div>
  );
}
