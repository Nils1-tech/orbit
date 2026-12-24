import { anyProviderConfigured } from "@/lib/gateway";
import { searchConfigured } from "@/lib/search";
import { authConfigured } from "@/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    modelConnected: anyProviderConfigured(),
    // True when a search provider is set (Tavily; Google Custom Search only until 1 Jan 2027).
    searchConnected: searchConfigured(),
    // Login is optional; the UI shows the sign-in button only when it's set up.
    authConfigured: authConfigured(),
  });
}
