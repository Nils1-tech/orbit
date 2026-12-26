import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/* Public pages for search engines. Add a path here when you add a new page. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const paths = [
    "",
    "/product",
    "/marketing",
    "/image",
    "/download",
    "/news",
    "/chat",
    "/terms",
    "/privacy",
  ];
  return paths.map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: p === "/news" ? "weekly" : "monthly",
    priority: p === "" ? 1 : 0.7,
  }));
}
