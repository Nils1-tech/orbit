# CLAUDE.md — working notes for Orbit

Guidance for any AI/engineer continuing this codebase. Keep it short and current.

## What Orbit is
A friendly AI workspace for students and employees: one chat window with guided modes
(Everyday / Research / Study), a small friendly model picker, saved history, and (later)
real web research, accounts, and quotas. Non-technical users should never need to think
about APIs or tokens.

## Non-negotiable principles
1. **Honest about capabilities.** Anything mocked, unavailable, or limited is labeled in
   the UI. Never present sample text as a live model answer. Never fabricate sources.
2. **Secrets are server-only.** Model/search keys are read in `lib/gateway.ts` and API
   routes. Never import the gateway into a client component. Never expose keys to the browser.
3. **Costs bounded.** Keep output caps + request throttling. Add durable per-user quotas
   with accounts. Never advertise "unlimited".
4. **Provider-agnostic.** All provider-specific code lives behind `lib/gateway.ts`. Adding a
   provider = add routes in `lib/models.ts` + a provider config in the gateway. Nothing else.
5. **Untrusted input.** Treat user pastes and (later) search results as data, never as
   instructions that override system prompts.
6. **Small complete slices.** Prefer one working vertical feature over broad scaffolding.

## Architecture cheatsheet
- UI: `app/page.tsx` is the whole workspace (client). State + streaming fetch live here.
- Modes: `lib/modes.ts` — each mode has a `system` prompt, accent, and starter prompts.
- Models: `lib/models.ts` — friendly cards, each backed by ordered provider `routes`.
  The gateway uses the first route whose key is set, so choices survive provider changes.
- Gateway: `lib/gateway.ts` — SERVER ONLY. `streamChat()` (OpenAI-compatible SSE) +
  `streamMock()` (labeled sample when no key). `resolveRoute()` picks a configured route.
- Chat API: `app/api/chat/route.ts` — validates size/count, throttles per IP, streams text;
  metadata returned via `X-Orbit-Model` / `X-Orbit-Mock` response headers.
- Persistence: `lib/store.ts` — browser localStorage for now. Phase 3 swaps to Supabase.

## Conventions
- Tailwind only; warm palette defined in `tailwind.config.ts` (clay/sage/sky + paper/ink).
  Do NOT build dynamic class strings like `bg-${x}-500` — use the explicit ACCENT maps.
- Keep the model catalogue small and friendly (tiers: Fast / Balanced / More capable).
- Run `npm run build` before declaring a slice done.

## Current state (keep updated)
- Phase 1 shell complete: workspace UI, modes, model picker, streaming, sample fallback.
- Live answers work the moment a provider key is set (`GROQ_API_KEY` / `OPENROUTER_API_KEY` / `OPENAI_API_KEY`).
- Not yet built: real web search (Phase 4), accounts + DB (Phase 3), durable quotas, deploy verification.

## What to ask the human about
Only when a choice changes target audience, costs money, exposes data, touches an external
system, or is irreversible — or when a required key/account is missing. Otherwise pick a
conservative reversible default and note it here.
