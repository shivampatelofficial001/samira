import Image from "next/image";

export function SamiraLogo({ className = "h-9 w-auto" }: { className?: string }) {
  return (
    <div className="inline-flex items-center shrink-0">
      <Image
        src="/samira-logo.png"
        alt="SAMIRA by Alphabet Infosystems"
        width={144}
        height={36}
        priority
        className={`${className} object-contain select-none`}
      />
    </div>
  );
}
