import { ImageResponse } from "next/og";

/* The picture shown when a link to Orbit is shared. Drawn on request, so there is no file to keep. */
export const runtime = "edge";
export const alt = "Orbit: free AI for study, work and business";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const ring = (w: number, h: number, color: string) => ({
  position: "absolute" as const, left: 900 - w / 2, top: 300 - h / 2, width: w, height: h,
  borderRadius: "50%", border: `3px solid ${color}`, transform: "rotate(-24deg)",
});
const ball = (x: number, y: number, r: number, color: string) => ({
  position: "absolute" as const, left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", backgroundColor: color,
});

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", backgroundColor: "#0e1a40", color: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={ring(760, 300, "#31437c")} />
        <div style={ring(560, 212, "#5d7dea")} />
        <div style={ball(900, 300, 128, "#ffb528")} />
        <div style={ball(1112, 142, 27, "#5d7dea")} />
        <div style={ball(668, 330, 16, "#7bc6d3")} />
        <div style={{ position: "absolute", left: 80, top: 80, bottom: 80, width: 640, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 46, fontWeight: 700 }}>Orbit</div>
          <div style={{ display: "flex", fontSize: 78, fontWeight: 700, lineHeight: 1.05 }}>Free AI for study, work and business</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
