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
- ✅ Responsive sidebar: new conversation, history list, delete, save-status note.
- ✅ Chat layout: streaming replies, loading dots, copy, retry, error state.
- ✅ Four guided modes (Everyday / Research / Study / Code) that tune system prompt + UI.
- ✅ Effort dial (Quick / Balanced / Smart / Max); model names stay hidden.
- ✅ Prompt starter cards per mode; empty / loading / error / sample states.
- ✅ Clearly-labeled "sample mode" when no provider key is set.

## Phase 2 — live model chat 🟡
- ✅ Server-only model adapter (`lib/gateway.ts`), streaming, provider allowlist via routes.
- ✅ Clear error handling; output length cap; basic per-IP request throttle.
- ✅ Admin "kill switch" is implicit (remove a provider key to disable its routes).
- 🟡 Daily quotas: built and durable with Neon (`lib/quota.ts`, `usage_daily`), but switched off for the
  free-for-all launch (`METERED = false` in `lib/plans.ts`). Cost accounting is not started.
- ⬜ Confirm each exposed model's free-access + redistribution terms before public launch.

## Phase 3 — accounts & saved conversations 🟡
- ✅ Optional Google sign-in (NextAuth v5, JWT sessions) in `auth.ts`. Not Supabase (owner decision).
- ✅ Neon Postgres tables, created on first use (`lib/db.ts`). Every query filters by the signed-in user.
- ✅ Signed-out chats are never saved. Signed-in chats go to localStorage (`lib/store.ts`) and sync to Neon
  through `lib/sync.ts` + `/api/conversations` when `DATABASE_URL` is set.
- ✅ Delete a conversation, including its synced copy.
- ⬜ Account deletion in the app. Today it is a manual request, which needs a public contact email.
- ⬜ Row-level security in the database (ownership is enforced in the queries only).

## Phase 4 — real web research 🟡
- ✅ Server-side search (`lib/search.ts`), on when a search key is set.
- ✅ Retrieve → answer → cite with real clickable sources.
- ✅ No results or a failed search falls back to a normal answer; citations are never fabricated.
- ⬜ Tell the user when a search was tried and failed.

## Phase 5 — release polish 🟡
- ✅ Metadata, sitemap, social image, analytics; privacy and terms pages.
- ⬜ Public contact email (`NEXT_PUBLIC_CONTACT_EMAIL`) and owner review of the legal wording.
- ⬜ Mobile + accessibility pass.
- ⬜ Usage alerts, error reporting, backup/restore notes, operator docs.

## Phase 6 — release 🟡
- ✅ Deployed on Vercel; Google sign-in checked live by the owner.
- ⬜ Verify the main journey on desktop + mobile, and document production setup.

## Decisions log (reversible defaults chosen without asking)
- **Fresh build, not a migration** — the local prototype folder wasn't reachable from the
  cloud session; user asked to start from scratch.
- **OpenAI-compatible providers only at first** (OpenRouter / Groq / OpenAI). Direct
  Anthropic/Google can be added as routes later; OpenRouter already reaches those models.
- **localStorage for Phase 1 history** — lets the shell be fully usable before auth; isolated
  in `lib/store.ts`. Superseded: chats are now saved only when signed in, with Neon for sync.
- **Warm, light visual identity** — matches the brief's "quiet, warm" style.

## Known blockers for the human
- To get **real answers**: add a provider key (`GROQ_API_KEY` free, or `OPENROUTER_API_KEY`).
- For **sign-in**: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`. For **cross-device sync**: a Neon `DATABASE_URL`.
- To ship **research with sources**: a web-search API key.
