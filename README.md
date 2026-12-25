# Orbit

**One place to research, learn, write, and plan — with the right AI model for the task.**

Orbit is a friendly, dependable AI workspace for students and employees. Start a
conversation, pick a task mode and effort level, get a useful response, and sign in to find it again later —
no need to understand APIs, tokens, or model infrastructure.

Built with **Next.js (App Router) · TypeScript · Tailwind CSS**.

## Status

This is an actively-built first version. See [`BUILD_PLAN.md`](./BUILD_PLAN.md) for the
phased roadmap and what is real vs. still mocked right now.

- ✅ **Chat workspace** — responsive layout, sidebar + history, four guided modes
  (Everyday / Research / Study / Code), an effort dial, prompt starters, streaming replies.
- ✅ **Server model gateway** — provider-agnostic, streaming, secrets stay server-side.
  Runs in clearly-labeled **sample mode** until a provider key is added, then answers live.
- ✅ **Research sources** — cited web results when a search key is set.
- ✅ **Optional Google sign-in** — chats are saved only when signed in, and sync across devices with a
  Neon database. Signed-out chats are not saved.
- ⏸️ **Daily quotas** — built, but switched off for the free launch. Rate and size limits still apply.
- ⏳ **Payments, in-app account deletion** — not built yet (see build plan).

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add a model key for real answers
npm run dev
```

Open http://localhost:3000.

Without any key, Orbit works but replies are **clearly marked samples**. To get real
answers, add one provider key to `.env.local` (easiest: `GROQ_API_KEY`, free, or
`OPENROUTER_API_KEY` for many models) and restart.

## How it's organized

```
app/
  page.tsx              # the landing page
  chat/page.tsx         # the chat workspace (client)
  layout.tsx            # root layout + metadata
  api/chat/route.ts     # streaming chat endpoint (validation, limits, throttle)
  api/status/route.ts   # reports whether a model/search provider is connected
components/
  Logo.tsx              # Orbit mark + wordmark
lib/
  modes.ts              # the 4 guided modes + their system instructions + starters
  models.ts             # friendly model catalogue → concrete provider routes
  gateway.ts            # SERVER-ONLY provider gateway (streaming) + sample fallback
  store.ts              # signed-in conversation persistence (browser localStorage)
  types.ts              # shared types
```

## Principles (from the product brief)

- **Honest about capabilities** — mocks and unavailable features are labeled; no fake
  sources, no sample text passed off as a live answer.
- **Secrets stay server-side** — no keys in the browser bundle or the repo.
- **Costs stay bounded** — output limits + request throttling now; per-user daily
  quotas are built but off for the free launch.
- **Provider choice is flexible** — all provider behavior sits behind `lib/gateway.ts`.

## Deploy

Vercel is the proposed host: push to Git, import the repo, add any model keys in project
settings, and deploy. Nothing is called "live" until the deployed app and the main flow
have been verified on desktop and mobile.
