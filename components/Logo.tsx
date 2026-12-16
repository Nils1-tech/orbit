export function OrbitMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="orbit-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d6744a" />
          <stop offset="1" stopColor="#c85c32" />
        </linearGradient>
      </defs>
      {/* orbit ring */}
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="7"
        transform="rotate(-28 16 16)"
        fill="none"
        stroke="#c85c32"
        strokeOpacity="0.35"
        strokeWidth="2"
      />
      {/* core */}
      <circle cx="16" cy="16" r="5.5" fill="url(#orbit-g)" />
      {/* satellite */}
      <circle cx="27" cy="9" r="2.4" fill="#5c879b" />
    </svg>
  );
}

export function OrbitWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <OrbitMark />
      <span className="text-[1.15rem] text-ink">Orbit</span>
    </span>
  );
}
