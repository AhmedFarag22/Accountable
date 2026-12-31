export function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`grid size-[52px] shrink-0 place-items-center rounded-2xl bg-solid text-on-solid ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M3 5c7 0 11 4 18 5M3 19c7 0 11-4 18-5" />
      </svg>
    </div>
  )
}
