/* The mark: a marigold sun, its ring passing behind and in front, and one blue satellite.
   The ring and the name take the colour of the text around them, so it works on night too. */
export function OrbitMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <g transform="rotate(-26 16 16)">
        <path d="M2 16a14 5.6 0 0 1 28 0" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.8" />
        <circle cx="16" cy="16" r="7.4" fill="#ffb528" />
        <path d="M2 16a14 5.6 0 0 0 28 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="26.2" cy="12.2" r="2.7" fill="#5d7dea" />
      </g>
    </svg>
  );
}

export function OrbitWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <OrbitMark />
      <span className="display text-[1.35rem] leading-none">Orbit</span>
    </span>
  );
}

/** How hard Orbit thinks: a sun with one ring for Quick, up to four for Max. */
export function EffortMark({ rings, small = false, className = "h-5 w-5" }: { rings: number; /** Beside text: only the lit rings, drawn heavier. */ small?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor">
      <circle cx="12" cy="12" r={small ? 2.6 : 2.2} fill="#ffb528" stroke="none" />
      {[4.4, 6.6, 8.8, 11].map((r, i) => (!small || i < rings) && <circle key={r} cx="12" cy="12" r={r} strokeWidth={small ? 1.1 : 1.3} strokeOpacity={i < rings ? 0.95 : 0.16} />)}
    </svg>
  );
}
