import Image from "next/image";

export function SamiraLogo({ className = "h-9 w-auto" }: { className?: string }) {
  return (
    <div className="inline-flex items-center shrink-0">
      <Image
        src="/samira-logo.svg"
        alt="SAMIRA by Alphabet Infosystems"
        width={160}
        height={74}
        unoptimized
        priority
        className={`${className} object-contain select-none`}
      />
    </div>
  );
}
