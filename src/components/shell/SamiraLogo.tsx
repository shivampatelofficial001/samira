import Image from "next/image";

export function SamiraLogo({ className = "h-11 w-auto" }: { className?: string }) {
  return (
    <div className="inline-flex items-center shrink-0">
      <Image
        src="/samira-logo.svg"
        alt="SAMIRA by Alphabet Infosystems"
        width={220}
        height={102}
        unoptimized
        priority
        className={`${className} object-contain select-none`}
      />
    </div>
  );
}
