import Image from "next/image";

export function SamiraLogo({
  compact = false,
  className = "h-8 w-auto",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      <Image
        src={compact ? "/samira-stars-icon.png" : "/samira-logo.png"}
        alt="SAMIRA by Alphabet Infosystems"
        width={compact ? 32 : 128}
        height={32}
        priority
        className={`${className} object-contain select-none`}
      />
    </div>
  );
}
