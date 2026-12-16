import { NextRequest } from "next/server";
import { getMode } from "@/lib/modes";
import { getModel } from "@/lib/models";
import { resolveRoute, streamChat, streamMock, type ChatMsg } from "@/lib/gateway";
import type { ChatRequest } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Guardrails (architect: validate size, limit output, throttle abuse).
const MAX_MESSAGES = 40;
const MAX_CHARS_PER_MSG = 12_000;
const MAX_TOTAL_CHARS = 48_000;

// Best-effort in-memory throttle. A durable per-user quota arrives with accounts (Phase 3).
const WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function throttled(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > MAX_REQ_PER_WINDOW;
}

function bad(status: number, message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anon";
  if (throttled(ip)) return bad(429, "Too many requests. Please slow down for a moment.");

  let body: ChatRequest;
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return bad(400, "Invalid request body.");
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0) return bad(400, "No messages provided.");
  if (messages.length > MAX_MESSAGES) return bad(400, "This conversation is too long.");

  let total = 0;
  for (const m of messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string")
      return bad(400, "Malformed message in conversation.");
    if (m.content.length > MAX_CHARS_PER_MSG) return bad(400, "A message is too long.");
    total += m.content.length;
  }
  if (total > MAX_TOTAL_CHARS) return bad(400, "This conversation is too large to send.");

  const mode = getMode(body.mode);
  const model = getModel(body.modelId);
  const route = resolveRoute(model.routes);

  const chatMessages: ChatMsg[] = [
    { role: "system", content: mode.system },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const encoder = new TextEncoder();
  const isMock = !route;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const gen = route ? streamChat(route, chatMessages) : streamMock();
        for await (const chunk of gen) controller.enqueue(encoder.encode(chunk));
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown model error";
        controller.enqueue(
          encoder.encode(`\n\n[Orbit couldn't reach the model: ${msg}]`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Orbit-Mock": isMock ? "1" : "0",
      "X-Orbit-Model": isMock
        ? "Sample (no model connected)"
        : `${model.name} · ${route!.provider}/${route!.model}`,
    },
  });
}
