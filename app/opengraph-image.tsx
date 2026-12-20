import { ImageResponse } from "next/og";

/* Branded social-share image, generated at the edge (no binary asset to maintain).
   Used for Open Graph and Twitter cards across the site. */
export const runtime = "edge";
export const alt = "Orbit — your friendly, free AI workspace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "90px",
          backgroundColor: "#faf6f0",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "28px" }}>
          <div
            style={{
              display: "flex",
              width: "88px",
              height: "88px",
              borderRadius: "999px",
              backgroundColor: "#c85c32",
            }}
          />
          <div style={{ display: "flex", fontSize: "84px", fontWeight: 700, color: "#2c2622" }}>
            Orbit
          </div>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "44px",
            fontSize: "48px",
            fontWeight: 700,
            color: "#2c2622",
            maxWidth: "940px",
          }}
        >
          Your friendly, free AI workspace
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "22px",
            fontSize: "30px",
            color: "#6b6058",
            maxWidth: "960px",
            lineHeight: 1.4,
          }}
        >
          Chat, research with real sources, write code, and learn — many AI models, one simple place.
        </div>
        <div style={{ display: "flex", gap: "16px", marginTop: "52px" }}>
          {["Everyday", "Research", "Study", "Code"].map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                padding: "12px 26px",
                borderRadius: "999px",
                border: "2px solid #e7ddd0",
                color: "#2c2622",
                fontSize: "26px",
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
