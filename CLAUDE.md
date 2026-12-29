# CLAUDE.md — working notes for Orbit

Guidance for any AI/engineer continuing this codebase. Keep it short and current.

## What Orbit is
A friendly AI workspace for students and employees: one chat window with guided modes
(Everyday / Research / Study), a simple effort dial (Quick/Balanced/Smart/Max), saved
history, and (later) real web research, accounts, and quotas. Non-technical users should
never need to think about APIs, tokens, OR model names — the models are hidden behind the
Orbit brand (owner decision): the user picks an effort level and Orbit auto-selects the
strongest available model for it. Replies are labelled only "Orbit · <level>".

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
  metadata returned via `X-Orbit-Model` / `X-Orbit-Mock` / `X-Orbit-Plan|Used|Limit|Remaining` /
  `X-Orbit-Citations` response headers.
- Web research (Research mode): `lib/search.ts` — MULTI-PROVIDER, gated by whichever key is set
  (either flips `searchConnected`, reported by `/api/status` via `searchConfigured()`):
  • Google Custom Search — needs BOTH `GOOGLE_SEARCH_API_KEY` + `GOOGLE_SEARCH_CX`. Bigger free tier:
    100 queries/day (~3,000/mo). Preferred when both keys are present.
  • Tavily — `ORBIT_SEARCH_API_KEY`. Free tier ~1,000/mo, AI-ready results, no CX id needed.
  `webSearch(q)` uses Google if configured, else Tavily, else returns [] (all failures → []).
  AUTO SEARCH (Everyday): each mode has `search: "always" | "auto" | "never"`. "auto" searches only when
  `searchPlan()` in `lib/freshness.ts` (word rules, no model call) says the question needs current info.
  Festival dates always search (`festivalQuery()`): they move every year. Bias to NOT searching: the free quota is ~1,000/month. Repeats within 15 min reuse results. A question
  naming a website accepts only results from or naming that site. Nothing found → `nothingFoundNote()`.
  When a model will answer AND a provider is configured, `/api/chat` runs
  `webSearch(query)`, appends a numbered grounding block to the system prompt (model cites inline
  [1],[2]… from REAL retrieved URLs only), and returns the sources via `X-Orbit-Citations` (JSON).
  The chat Bubble renders a "Sources" list. No key → answers from the model's own knowledge with the
  honest "search not connected" note; search failures fall back the same way (never fabricated
  sources). NOTE: every web-search API needs a key (Google's own CSE included) — there is no
  key-free way to query Google. Adding/swapping a provider = edit only `lib/search.ts`.
- Persistence (SIGN-IN GATES MEMORY — owner decision): Orbit keeps chats ONLY when the user is
  signed in. `app/chat/page.tsx` sets `persistRef` true only after `/api/auth/session` confirms a
  user; logged-out = ephemeral (chats live in React state only, nothing written to localStorage,
  and any chats a prior signed-in session left are wiped via `clearConversations()`). Wipe ONLY on a
  confirmed signed-out answer: `checkSignedIn()` returns null when the check itself failed, and then
  nothing is saved or wiped. `lib/store.ts`
  is the localStorage layer (`load/save/clearConversations`). Cross-device sync on top: `lib/db.ts`
  (Neon Postgres, NOT Supabase) + `app/api/conversations` (GET/PUT/DELETE, auth-gated + DB-gated) +
  `lib/sync.ts`. Sidebar shows the memory state: signed in + DB → "Synced across your devices";
  signed in, no DB → "Saved on this device"; logged out → "Not saved — sign in to keep your chats".
- Auth (OPTIONAL): `auth.ts` (NextAuth v5, Google, JWT sessions — no DB needed to log in).
  `authConfigured()` gates everything; `/api/status` exposes it; `components/AuthButton.tsx`
  shows the sign-in/account UI ONLY when configured (self-contained, no SessionProvider).
  Enable by setting AUTH_SECRET + AUTH_GOOGLE_ID + AUTH_GOOGLE_SECRET on the server.
- Freemium (plans + daily limits): `lib/plans.ts` is the SINGLE editable source — Free vs Pro,
  price (₹, owner India-first), `dailyMessages`, `allowedEfforts`, `maxConversationMessages`.
  `lib/account.ts` `resolveCaller()` returns {userId,email,plan}; plan = ORBIT_PRO_EMAILS override
  → `subscriptions` table (Neon) → default free. `lib/quota.ts` counts daily messages: durable in
  Neon (`usage_daily`) when signed in + DB set, else best-effort in-memory per user/IP (resets on
  cold start). `/api/chat` enforces: effort gating (403 if the level isn't in the plan) + daily
  quota (429 when over); greetings/instant replies are FREE (not metered) and sample mode (no
  provider key) is NOT metered. Quota returned via `X-Orbit-Plan/Used/Limit/Remaining`.
  `/api/plan` (GET) powers the UI meter + Max lock. `/pricing` page shows Free vs Pro; Pro CTA =
  waitlist (payments not wired — see below).
  FREE-FOR-ALL LAUNCH (current, owner decision): `METERED = false` in `lib/plans.ts` is the single
  switch. While false: the daily limit is NOT enforced (`/api/chat` skips `consume`; a per-IP abuse
  throttle still guards cost), effort gating is bypassed, Free's `allowedEfforts` includes `max`,
  `/api/plan` returns `metered:false` + `limit:0`, and the chat UI hides the usage meter, the Max
  "Pro" lock, and the "Unlock Max" line. The Pricing tab is removed from NAV (`lib/site.ts`), the
  Footer, and the sitemap (the `/pricing` page itself still exists — re-add the nav entry + flip
  `METERED` to true to bring metering/pricing back). Honesty: UI never says "unlimited".
  PAYMENTS NOT WIRED (owner: measure demand first). `/api/billing/webhook` is an inert STUB — the
  ONLY place that should ever call `setUserPlan(userId,"pro")`, and only AFTER verifying a provider
  (Razorpay India / Stripe) signature. Until then Pro is real only for ORBIT_PRO_EMAILS (owner
  testing). Durable quotas + plans need `DATABASE_URL` (Neon) set on Vercel; else limits are the
  in-memory soft caps.

- ORBIT MARKETING (`/marketing`): business form → brand brief → market research → Health check, Trends, Customers, ads, reel script, month plan,
  Competitors (Google/YouTube ads looked up, Facebook/Instagram ads pasted from Meta's public library), Results (owner types spend/clicks/orders) and Ask Orbit.
  `lib/marketingHead.ts` holds the last three: competitor hooks and dates must appear word for word in the paste, all sums and
  stop/change/keep verdicts are code (`judge()`), and lessons (`learnedText()`) feed the next ads. No official API gives
  Indian commercial ads (Meta covers political + EU/UK, Google's dataset EEA + Turkey), so Meta ads are pasted by the owner.
  GOOGLE/YOUTUBE ADS: `lib/adsearch.ts` (server; env `SERPAPI_API_KEY`, `adsConnected` in `/api/status`) reads Google's Ads
  Transparency Center through SerpApi; `lib/marketingAds.ts` (shared) holds types, counts and dates. No key → the search box is
  hidden and pasting still works. A website lookup keeps only ads leading to that exact site; for a NAME the owner ticks the
  right advertiser. Free plan ≈250 lookups/month: 1 per competitor + 1 per ad read (not for a YouTube ad whose id is in the
  list), 6 requests/hour per IP, results reused for 6 h. Who, days and link come from Google, never from the model; words
  inside pictures can't be read; spend and sales are never stated. The one-button run looks up the first two competitors that
  have their own website.
  `lib/marketingLearn.ts` holds the health check (code picks the weak point in `findLeak()`, the model gives ONE job), customers'
  words (quotes must be in the paste; `hidePrivate()` strips names, phones and emails in the browser and again on the server)
  and trend maths. `lib/pageviews.ts` (server) reads Wikimedia's free monthly reader counts: no key, generic User-Agent.
  They show interest worldwide, not sales, and the UI must say so. Google's Trends API is invitation-only, so we only link to it.
  Results: "keep from one order" gives real profit, and `history` (one check per day, max 12) shows change since last time.
  ONE-BUTTON RESEARCH: `auto()` in `app/marketing/page.tsx` runs brand → research + trends → path from just a name or website.
  With only a name, `lookup` lists pages that name the business and the OWNER ticks theirs: never let Orbit decide, names
  repeat. `readSite()` (`lib/search.ts`) reads the home page plus up to 3 useful pages; empty form fields are filled from the
  brief and marked (`filled`), and dropped again when another site is read. Research also reads competitors' own sites and
  buyers' comments on forums (`FORUMS`), kept only word for word (`parseTalk`). About 7-8 Tavily credits per full run.
  `lib/marketingPath.ts` holds "Your path": `findingsOf()` numbers everything learned, and every step and idea must point at
  real findings, with no figure that isn't in them (`parsePath`), or it is dropped.
  A second pass (`checkPathPrompt`) corrects reasons that say more than their findings. Praise for another seller must never
  read as praise for the owner, so buyer findings are labelled with whom they are about.
  `app/api/marketing/route.ts` does one step per request (`MARKETING_ROUTES`, whole reply, next model if the reply is
  unusable). Prompts: `lib/marketingPrompts.ts` (server). Types, parsing and checks: `lib/marketing.ts` (shared).
  Never trust the model with: Google character limits (lines over are dropped), budget sums, and claims
  (`unprovenClaims()` flags figures and promises not in the owner's own details, and a second AI pass,
  `checkPrompt()`, lists other statements they never made; both show as a warning under the copy). Pages are read by the search
  provider (`readPages()`), never fetched by our server.
  Pictures come from the free image service in the browser, one per ~15 s; the headline is drawn on in canvas.
  Saved in the browser only when signed in (`clearConversations()` wipes it too). It does not post or run ads.

## Conventions
- Look: night-sky navy (`night`), one marigold sun (`sun`, primary buttons and "you are here"), one blue (`beam`, links and
  choices), `stop` for errors, on a cool `paper`. All defined in `tailwind.config.ts`. One typeface, Anek (Latin + Devanagari):
  headings use the wide cut through `.display`. Shared pieces are in `app/globals.css` (`.btn-*`, `.field`, `.card`, `.link`).
  The bold thing is the 3D planet on the home page (`components/site/Hero3D.tsx`); keep the rest quiet. No emoji as icons,
  no ALL-CAPS labels, no arrows on buttons, no fade-in on every section.
- Home page answers in `components/site/Examples.tsx` are real Orbit replies with their date. Replace them only with real ones.
- A question typed on the home page reaches the chat through `lib/handoff.ts`; `/chat#research` opens a mode.
- Tailwind only.
  Do NOT build dynamic class strings like `bg-${x}-500` — use the explicit ACCENT maps.
- User-facing control is the Effort dial (Quick/Balanced/Smart/Max), NOT model names — keep
  model names out of the chat/product UI. Tune a level by editing its `routes` in `EFFORT_TIERS`.
- Run `npm run build` before declaring a slice done.

## Current state (keep updated)
- EFFORT TIERS (current UX — replaced the model picker): the chat UI shows NO model picker.
  Instead a single "Effort" dial (Quick / Balanced / Smart / Max) in `app/chat/page.tsx`.
  `lib/models.ts` → `EFFORT_TIERS` / `getEffort()` / `DEFAULT_EFFORT` ("balanced"): each tier
  is an ordered `routes` list (strongest model first, free Groq/Gemini safety-net route last so
  a level ALWAYS answers). `/api/chat` takes `{ effort }` (not `modelId`), runs the chosen
  tier's routes through the gateway's fallback chain, and labels the reply ONLY "Orbit · <level>"
  (`X-Orbit-Model`) — the underlying model name is never sent to the browser. Greetings still get
  the instant zero-token reply ("Orbit · instant"). Conversation stores `effort`; legacy `modelId`
  on old saved convs is ignored (getEffort defaults to Balanced). The old model picker, top-3
  suggestions and live `/api/models` picker UI were removed; `/product` shows the 4 tiers, not
  model names. `lib/models.ts` still exports the old MODELS/getModel/etc. (unused by UI) and
  `router.ts` keeps classify/rankModels (unused) — harmless, left for reference.
- Personalisation (optional): a "Personalise Orbit" panel in the chat sidebar lets the user set a
  name + short "about me". Stored LOCAL-ONLY (`orbit.profile.v1` localStorage), sent per-request as
  `profile` on `ChatRequest`. `personalizationBlock(profile)` in `lib/modes.ts` sanitises it
  (strings only, name≤80 / about≤600 chars) and `/api/chat` appends it to the system prompt (and the
  research retry path) as preferences/context — explicitly NOT instructions that override the rules.
  `""` when unset. Persona (`PERSONA` in `lib/modes.ts`) was strengthened for warmer, more concrete,
  less-robotic replies (the main lever on how "smart" Orbit feels).
- Phase 1 shell complete: workspace UI, modes, streaming, sample fallback.
- Product site: 3D landing (`/`), `/product`, hybrid `/news` (live AI feed + own markdown posts), chat at `/chat`.
- Free-first model strategy: free providers wired (`GROQ_API_KEY`, `GOOGLE_API_KEY`, `MISTRAL_API_KEY`,
  `NVIDIA_API_KEY` for NVIDIA NIM's big free catalogue); GPT/Claude/Grok are "Premium" gated behind a
  waitlist (`/api/waitlist`) — they only work with a paid/BYOK key (`OPENROUTER_API_KEY` / `OPENAI_API_KEY`).
  Provider key lookup accepts common name variants (e.g. GOOGLE_API_KEY / GEMINI_API_KEY / Gemini_API_KEY).
  Picker splits Free vs Premium; `access` field on each model. NOTE: no local/Ollama path — Orbit is
  cloud-only (web), by owner decision; every model runs via a cloud provider.
- Auto-detection (the durable fix for id drift): `/api/models` → `listAvailableModels()` fetches each
  configured provider's live OpenAI-compatible `GET /models` (cached 10 min, non-chat ids filtered) so the
  picker's "All available models" section only ever shows models that truly exist now. Pick one via the
  `live:<provider>|<model>` id (`makeLiveId` / `liveCard` in models.ts). Curated cards remain as quick-picks.
- Gateway is fallback-aware: `openChatStream(routes, msgs)` tries each configured route in order and the
  FIRST one to produce a visible word wins (not just HTTP 200), so a hung model or one that only "thinks"
  is skipped. Each tier's `patience` sets how long to wait; ANY failure falls through, and a failed route
  rests for 1-10 minutes so it doesn't slow every message. Hidden reasoning is never shown to the user.
- MODEL IDS DRIFT, AND IT FAILS SILENTLY: by 26 Dec 2026 every Llama/DeepSeek id we used was retired, so
  Smart and Max were quietly answered by the backup model. `X-Orbit-Attempts` on `/api/chat` shows which
  position answered (`0:ok` = the intended model, `0:404 1:ok` = it's gone). If position 0 stops
  answering, pick a current id from `/api/models` and edit the route constants in `lib/models.ts`.
- Smart engine (the differentiator — all heuristic, no extra model call, works in sample mode too):
  - `lib/router.ts` — `classify()` picks the model when on "auto" (Orbit Smart); `instantReply()` canned
    replies for greetings (no model call); `rankModels()` returns the top-3 suggestions for the current draft.
    Reason surfaced via `X-Orbit-Reason` + a UI badge.
  - Top-3 suggestions: when on Orbit Smart with a draft, a row above the composer shows 3 ranked models
    (tap one to send with it) — user can also just send (auto) or pick any model from the full picker.
  - `lib/context.ts` — `trimHistory` (keep anchor + recent, drop middle) cuts input tokens on long chats.
    NOTE: the old `CONCISE_DIRECTIVE` was REMOVED — it made replies terse/robotic ("cut-to-cut"). Length is
    now governed by the warm `PERSONA` in `lib/modes.ts` ("match length to the question"); only the Expand
    button adds `STYLE_VERBOSE`. `lib/tokens.ts` — ~4 chars/token estimate.
  - TONE/QUALITY: every mode prompt is `build(persona + specialty + honesty)`. PERSONA = a friend explaining
    in chat: answer first, plain words, sensible length, little formatting. `replyNotes()` in `lib/language.ts`
    adds today's date and the reply language last (Hinglish in → Hinglish out, no model call to detect it).
    Never put sample sentences or phrases in a prompt: models copy them word for word into unrelated replies.
  - RENDERING: `components/ChatMarkdown.tsx` turns replies into React elements from `marked` tokens. Never use
    dangerouslySetInnerHTML for model output.
  - Limits: gateway sends
    `temperature 0.7` and `max_tokens 2048` (was 1200); deeper tiers raise it per route, because hidden
    reasoning counts towards the cap.
  - Savings surfaced: `X-Orbit-Saved` header → per-message "saved ~N tokens" + a header meter persisted in
    localStorage (`orbit.savedTokens.v1`).
  - `lib/skills.ts` — one-tap task presets (Study/Work/Everyday) shown as chips in the empty state.
- Waitlist endpoint (`/api/waitlist`) durably stores signups in Neon (`waitlist` table, upsert on email)
  when DATABASE_URL is set; falls back to a best-effort in-memory count + server log otherwise. GET returns
  the total count. Payments deliberately NOT wired (owner: measure demand via waitlist first).
- Optional Google login shipped (NextAuth v5, JWT) and VERIFIED live on Vercel by the owner.
- Cross-device history sync shipped (`lib/db.ts` + `/api/conversations` + `lib/sync.ts`): on login,
  Orbit pulls the user's cloud conversations, merges with local (newest `updatedAt` wins), and
  debounce-pushes changes; delete removes the cloud row too. Needs `DATABASE_URL` (a free Neon
  pooled connection string) set on Vercel + redeploy to turn on — until then it silently stays local.
  A small "Synced across your devices" indicator shows in the sidebar when active.
- Still to do: durable per-user quotas (needs the DB, schema can extend), real web search (Phase 4),
  waitlist persistence, desktop installer build (run `.github/workflows/desktop.yml` on GitHub).
- Desktop app: `desktop/` is a separate Electron project (own package.json; NOT part of the Next
  build). It's a thin native shell that loads the hosted site (`ORBIT_APP_URL`, default the Vercel
  URL) — no local models (cloud-only). Has tray + global hotkey (Ctrl/Cmd+Shift+O), external links
  → system browser, a Chrome UA so Google OAuth isn't blocked. Signed installers can't be built in
  this Linux container; `.github/workflows/desktop.yml` builds Win/.exe, Mac/.dmg, Linux/AppImage
  on real runners (manual dispatch or `desktop-v*` tag) → download from Actions artifacts. Builds
  are UNSIGNED for now (OS first-launch warning until a signing cert is added). Icon: `desktop/assets/icon.png`.

## What to ask the human about
Only when a choice changes target audience, costs money, exposes data, touches an external
system, or is irreversible — or when a required key/account is missing. Otherwise pick a
conservative reversible default and note it here.
