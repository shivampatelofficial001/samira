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
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-[#D6D3CD]">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A04E32] mb-1">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-[#18181B]">
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-[#4A4945] mt-1 max-w-2xl leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex items-center gap-2 shrink-0">{actions}</div>
      ) : null}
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
  tint?: "default" | "lavender" | "navy" | "elevated" | "inset";
}) {
  const tone =
    tint === "elevated" || tint === "navy"
      ? "bg-[#FFFFFF] border-[#BDB9B0] shadow-[var(--shadow-elevated)]"
      : tint === "inset" || tint === "lavender"
      ? "bg-[#ECEAE5] border-[#D6D3CD]"
      : "bg-[#FAF9F7] border-[#D6D3CD]";

  return (
    <section className={`rounded-lg border ${tone} ${className}`}>
      {children}
    </section>
  );
}

export function StatusBadge({
  children,
  variant = "neutral",
}: {
  children: ReactNode;
  variant?:
    | "neutral"
    | "blue"
    | "gold"
    | "success"
    | "warning"
    | "danger"
    | "lavender";
}) {
  const styles: Record<string, string> = {
    neutral: "bg-[#ECEAE5] text-[#4A4945] border-[#D6D3CD]",
    blue: "bg-[#F5ECE8] text-[#884028] border-[#DFC5BB]",
    gold: "bg-[#F8F2E4] text-[#7A5610] border-[#E3D2AC]",
    success: "bg-[#EBF2EE] text-[#2C5E44] border-[#C6DACF]",
    warning: "bg-[#F8F2E4] text-[#7A5610] border-[#E3D2AC]",
    danger: "bg-[#F9ECEC] text-[#9E2A2B] border-[#E4C3C3]",
    lavender: "bg-[#ECEAE5] text-[#4A4945] border-[#D6D3CD]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${styles[variant]}`}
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
    <div className="rounded-lg border border-dashed border-[#BDB9B0] bg-[#FAF9F7] px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-[#ECEAE5] border border-[#D6D3CD] text-[#4A4945]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#18181B]">{title}</h3>
      <p className="text-xs text-[#6B6963] mt-1 max-w-sm mx-auto leading-relaxed">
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
      className="rounded-md border border-[#E4C3C3] bg-[#F9ECEC] px-4 py-2.5 text-xs font-medium text-[#9E2A2B]"
    >
      {message}
    </div>
  );
}
