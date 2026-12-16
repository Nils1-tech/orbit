# BUILD_PLAN.md — Orbit

Phased plan from the product brief, with what's done and what's next. Update as slices land.

Legend: ✅ done · 🟡 partial · ⬜ not started

## Phase 0 — understand & preserve ✅
- Read the product brief (architect handoff). Captured principles + architecture in `CLAUDE.md`.
- No prior prototype files were accessible, so Orbit was built fresh from the brief with its
  own warm visual identity (quiet, approachable — intentionally not a neon/dark look).

## Phase 1 — real web application shell ✅
- ✅ Next.js App Router + TypeScript + Tailwind scaffold.
- ✅ Orbit branding (mark + wordmark), warm palette.
- ✅ Responsive sidebar: new conversation, history list, delete, device-saved note.
- ✅ Chat layout: streaming replies, loading dots, copy, retry, error state.
- ✅ Three guided modes (Everyday / Research / Study) that tune system prompt + UI.
- ✅ Friendly model picker (Fast / Balanced / More capable) with transparency copy.
- ✅ Prompt starter cards per mode; empty / loading / error / sample states.
- ✅ Clearly-labeled "sample mode" when no provider key is set.

## Phase 2 — live model chat 🟡
- ✅ Server-only model adapter (`lib/gateway.ts`), streaming, provider allowlist via routes.
- ✅ Clear error handling; output length cap; basic per-IP request throttle.
- ✅ Admin "kill switch" is implicit (remove a provider key to disable its routes).
- ⬜ Cost/usage accounting + durable configurable free quota (needs a store — pairs with Phase 3).
- ⬜ Confirm each exposed model's free-access + redistribution terms before public launch.

## Phase 3 — accounts & saved conversations ⬜
- ⬜ Supabase Auth: sign up / in / out.
- ⬜ Postgres schema + migrations; row-level security; per-user conversation ownership.
- ⬜ Move persistence from localStorage → DB (`lib/store.ts` is the single swap point).
- ⬜ Delete conversation + account deletion; privacy copy.

## Phase 4 — real web research ⬜
- ⬜ Server-side search integration (behind `ORBIT_SEARCH_API_KEY`).
- ⬜ Retrieve → synthesize → cite with real clickable sources; grounded follow-ups.
- ⬜ Handle no-results / rate-limit; never fabricate citations (UI already honest about this).

## Phase 5 — release polish ⬜
- ⬜ Mobile + accessibility pass; metadata; privacy/terms/support pages.
- ⬜ Usage alerts, error reporting, backup/restore notes, operator docs.

## Phase 6 — release ⬜
- ⬜ Checks + fix release blockers; preview deploy; verify main journey desktop + mobile.
- ⬜ Document production setup. Only call it "live" after the deployed flow is confirmed.

## Decisions log (reversible defaults chosen without asking)
- **Fresh build, not a migration** — the local prototype folder wasn't reachable from the
  cloud session; user asked to start from scratch.
- **OpenAI-compatible providers only at first** (OpenRouter / Groq / OpenAI). Direct
  Anthropic/Google can be added as routes later; OpenRouter already reaches those models.
- **localStorage for Phase 1 history** — lets the shell be fully usable before auth; isolated
  in `lib/store.ts` for a clean swap to Supabase.
- **Warm, light visual identity** — matches the brief's "quiet, warm" style.

## Known blockers for the human
- To get **real answers**: add a provider key (`GROQ_API_KEY` free, or `OPENROUTER_API_KEY`).
- To ship **accounts**: a Supabase project + keys.
- To ship **research with sources**: a web-search API key.
