export function SamiraLogo({ size = 32 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-xl bg-gradient-to-br from-[#1579E6] via-[#0D3E7C] to-[#0A1F44] text-white flex items-center justify-center shadow-[0_3px_10px_rgba(21,121,230,0.28),inset_0_1px_0_rgba(204,233,255,0.35)] shrink-0"
    >
      <svg
        width={Math.round(size * 0.56)}
        height={Math.round(size * 0.56)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.2" fill="#CCE9FF" />
      </svg>
    </div>
  );
}
