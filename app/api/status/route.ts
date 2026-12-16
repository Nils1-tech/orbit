import { anyProviderConfigured } from "@/lib/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    modelConnected: anyProviderConfigured(),
    // Web search is a later phase; report it so the UI can be honest in Research mode.
    searchConnected: !!process.env.ORBIT_SEARCH_API_KEY,
  });
}
