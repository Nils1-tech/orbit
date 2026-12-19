import { anyProviderConfigured } from "@/lib/gateway";
import { authConfigured } from "@/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    modelConnected: anyProviderConfigured(),
    // Web search is a later phase; report it so the UI can be honest in Research mode.
    searchConnected: !!process.env.ORBIT_SEARCH_API_KEY,
    // Login is optional; the UI shows the sign-in button only when it's set up.
    authConfigured: authConfigured(),
  });
}
