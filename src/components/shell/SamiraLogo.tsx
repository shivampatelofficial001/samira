export function SamiraLogo({ className = "" }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 select-none ${className}`}>
      <span
        aria-hidden="true"
        className="w-7 h-7 rounded-md bg-[#A04E32] flex items-center justify-center shrink-0"
      >
        <span className="w-2.5 h-2.5 border-2 border-[#FAF9F7] rounded-[2px]" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-semibold tracking-tight text-[#18181B]">
          Samira
        </span>
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B6963] mt-0.5">
          Alphabet Infosystems
        </span>
      </span>
    </div>
  );
}
