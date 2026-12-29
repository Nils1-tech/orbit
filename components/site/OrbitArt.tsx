/* The picture for a story that has none: a sun, rings and moons placed from its title, so
   the same story always gets the same drawing. */
const SCENES = [
  { sky: "#0e1a40", ring: "#93a9f6", sun: "#ffb528", moon: "#5d7dea" },
  { sky: "#ffb528", ring: "#13203f", sun: "#fff7e2", moon: "#2f55d4" },
  { sky: "#2f55d4", ring: "#dfe7ff", sun: "#ffb528", moon: "#ffffff" },
  { sky: "#c9ebf0", ring: "#0a6474", sun: "#ffb528", moon: "#0f8a9d" },
];

export default function OrbitArt({ seed, className = "" }: { seed: string; className?: string }) {
  let n = 7;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const pick = (from: number, to: number) => {
    n = (n * 1664525 + 1013904223) >>> 0;
    return from + (n / 4294967296) * (to - from);
  };
  const s = SCENES[n % SCENES.length];
  const x = Math.round(pick(90, 310));
  const y = Math.round(pick(70, 170));
  const r = Math.round(pick(30, 62));
  const tilt = Math.round(pick(-38, 38));
  return (
    <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true" fill="none">
      <rect width="400" height="225" fill={s.sky} />
      <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
        <circle r={r} fill={s.sun} />
        {[1.7, 2.7, 3.9].map((k, i) => {
          const a = pick(0, Math.PI * 2);
          const [rx, ry] = [Math.round(r * k), Math.round(r * k * 0.42)];
          return (
            <g key={k}>
              <ellipse rx={rx} ry={ry} stroke={s.ring} strokeOpacity={0.75 - i * 0.2} strokeWidth="1.6" />
              <circle cx={Math.round(rx * Math.cos(a))} cy={Math.round(ry * Math.sin(a))} r={8 - i * 1.5} fill={s.moon} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
