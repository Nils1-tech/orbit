import { listAvailableModels } from "@/lib/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Auto-detect: returns the live list of models each configured provider actually
   serves right now (OpenAI-compatible GET /models), so the picker can offer only
   working models — no more retired-id 404s. Cached server-side for 10 min. */
export async function GET() {
  try {
    const providers = await listAvailableModels();
    return Response.json({ providers });
  } catch {
    return Response.json({ providers: [] });
  }
}
