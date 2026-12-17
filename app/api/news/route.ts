import { getAINews } from "@/lib/newsfeed";

export const runtime = "nodejs";
// Revalidate the aggregated feed every 30 minutes.
export const revalidate = 1800;

export async function GET() {
  const { items, ok } = await getAINews(24);
  return Response.json(
    { items, ok, fetchedAt: Date.now() },
    { headers: { "Cache-Control": "s-maxage=1800, stale-while-revalidate=3600" } },
  );
}
