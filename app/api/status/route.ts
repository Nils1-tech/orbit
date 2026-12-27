import { anyProviderConfigured } from "@/lib/gateway";
import { searchConfigured } from "@/lib/search";
import { adsConfigured } from "@/lib/adsearch";
import { authConfigured } from "@/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    modelConnected: anyProviderConfigured(),
    // True when EITHER search provider (Google Custom Search or Tavily) is set.
    searchConnected: searchConfigured(),
    // Orbit Marketing can look up competitors' Google and YouTube ads.
    adsConnected: adsConfigured(),
    // Login is optional; the UI shows the sign-in button only when it's set up.
    authConfigured: authConfigured(),
  });
}
