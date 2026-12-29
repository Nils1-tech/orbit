"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp, Check, ChevronDown, Code2, Copy, GraduationCap, Info, Lock, Maximize2, Menu, PencilLine, Plus, RotateCcw, Search, Trash2, UserRound, X,
} from "lucide-react";
import { EffortMark, OrbitMark, OrbitWordmark } from "@/components/Logo";
import AuthButton from "@/components/AuthButton";
import ChatMarkdown from "@/components/ChatMarkdown";
import { MODE_LIST, getMode } from "@/lib/modes";
import { EFFORT_TIERS, getEffort, DEFAULT_EFFORT, type EffortId } from "@/lib/models";
import { SKILLS, SKILL_BLANK, applySkill, type Skill } from "@/lib/skills";
import type { Conversation, Message, ModeId, Profile } from "@/lib/types";
import { takeOver } from "@/lib/handoff";
import { loadConversations, saveConversations, clearConversations, uid, titleFrom } from "@/lib/store";
import { checkSignedIn, fetchRemote, pushRemote, deleteRemote, mergeConversations } from "@/lib/sync";

const SAVED_KEY = "orbit.savedTokens.v1";
const PROFILE_KEY = "orbit.profile.v1";

const MODE_ICON: Record<ModeId, React.ComponentType<{ className?: string }>> = {
  everyday: PencilLine,
  research: Search,
  study: GraduationCap,
  code: Code2,
};

// Written out in full so Tailwind keeps them.
const ACCENT: Record<ModeId, string> = {
  everyday: "bg-sun-100 text-sun-700",
  research: "bg-sky-100 text-sky-700",
  study: "bg-sage-100 text-sage-700",
  code: "bg-beam-100 text-beam-700",
};

const PLACEHOLDER: Record<ModeId, string> = {
  everyday: "Ask Orbit anything",
  research: "What should Orbit look up?",
  study: "What are you learning?",
  code: "Paste code, or say what to build",
};

export default function Workspace() {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeId>("everyday");
  const [effort, setEffort] = useState<EffortId>(DEFAULT_EFFORT);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [effortMenu, setEffortMenu] = useState(false);
  const [savedTotal, setSavedTotal] = useState(0);
  const [waitlistModel, setWaitlistModel] = useState<string | null>(null);
  const [syncOn, setSyncOn] = useState(false);
  // null = still checking; true/false once /api/auth/session resolves.
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [signInUnknown, setSignInUnknown] = useState(false);
  const [profile, setProfile] = useState<Profile>({ name: "", about: "" });
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [plan, setPlan] = useState<{
    plan: string;
    planName: string;
    metered?: boolean;
    allowedEfforts: EffortId[];
    used: number;
    limit: number;
    remaining: number;
    authed: boolean;
  } | null>(null);

  useEffect(() => {
    const n = Number(localStorage.getItem(SAVED_KEY) || 0);
    if (!Number.isNaN(n)) setSavedTotal(n);
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        setProfile({ name: String(p?.name || ""), about: String(p?.about || "") });
      }
    } catch {}
  }, []);
  const saveProfile = useCallback((p: Profile) => {
    const clean = { name: (p.name || "").trim(), about: (p.about || "").trim() };
    setProfile(clean);
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(clean)); } catch {}
  }, []);
  const bumpSaved = useCallback((n: number) => {
    setSavedTotal((prev) => {
      const next = prev + n;
      try { localStorage.setItem(SAVED_KEY, String(next)); } catch {}
      return next;
    });
  }, []);
  const [status, setStatus] = useState<{ modelConnected: boolean; searchConnected: boolean } | null>(
    null,
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Persistence gate: Orbit keeps chats on this device ONLY when signed in. Stays
  // false until /api/auth/session confirms a user, so logged-out sessions never
  // touch localStorage (ephemeral). syncRef adds cross-device cloud sync on top,
  // and is true only when signed in AND a DATABASE_URL is set server-side.
  const persistRef = useRef(false);
  const syncRef = useRef(false);
  const convsRef = useRef<Conversation[]>([]);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { convsRef.current = convs; }, [convs]);
  const schedulePush = useCallback(() => {
    if (!syncRef.current) return;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => { pushRemote(convsRef.current); }, 1500);
  }, []);

  // On mount: find out the backend status and whether the user is signed in.
  //  • Signed in  → Orbit remembers: load this device's chats, and if the server
  //    has a DB, pull cloud history, merge, and keep it synced across devices.
  //  • Logged out → ephemeral: don't load or save anything, and wipe any chats a
  //    previous signed-in session left on this device. Chats live only in memory.
  //  • Couldn't tell (network blip) → save nothing, but never wipe: a failed check
  //    must not cost a signed-in user their chats.
  useEffect(() => {
    (async () => {
      let st: { modelConnected: boolean; searchConnected: boolean; authConfigured?: boolean } | null = null;
      try {
        const r = await fetch("/api/status");
        if (r.ok) st = await r.json();
      } catch {}
      setStatus(st); // stays null when the check failed: unknown is not "not connected"

      const signed = st ? (st.authConfigured ? await checkSignedIn() : false) : null;
      setSignedIn(signed);

      if (signed === null) {
        setSignInUnknown(true);
        return;
      }
      if (!signed) {
        // Not signed in → keep nothing on this device.
        persistRef.current = false;
        clearConversations();
        return;
      }

      // Signed in → persist on this device.
      persistRef.current = true;
      // Merge, so a message sent while the check was running isn't lost.
      const local = mergeConversations(convsRef.current, loadConversations());
      setConvs(local);
      saveConversations(local);

      // Add cross-device cloud sync when a DATABASE_URL is configured.
      const remote = await fetchRemote();
      if (!remote || !remote.synced) return; // signed in but no DB → device-only
      const merged = mergeConversations(loadConversations(), remote.conversations);
      setConvs(merged);
      saveConversations(merged);
      syncRef.current = true;
      setSyncOn(true);
      pushRemote(merged); // upload anything that existed only on this device
    })();
  }, []);

  // Load the caller's plan + today's usage (gates Max + powers the usage meter).
  const refreshPlan = useCallback(async () => {
    try {
      const p = await (await fetch("/api/plan")).json();
      setPlan(p);
    } catch {}
  }, []);
  useEffect(() => { refreshPlan(); }, [refreshPlan]);

  const active = convs.find((c) => c.id === activeId) || null;
  const messages = active?.messages || [];
  const curMode = active ? active.mode : mode;
  const curEffort = (active ? active.effort : effort) || DEFAULT_EFFORT;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, loading]);

  // Escape closes transient overlays.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEffortMenu(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const persist = useCallback((next: Conversation[]) => {
    setConvs(next);
    // Only touch localStorage when signed in; logged-out chats stay in memory only.
    if (persistRef.current) saveConversations(next);
    schedulePush();
  }, [schedulePush]);

  function startNew() {
    setActiveId(null);
    setSidebarOpen(false);
    setInput("");
    taRef.current?.focus();
  }

  function deleteConv(id: string) {
    const next = convs.filter((c) => c.id !== id);
    persist(next);
    if (syncRef.current) deleteRemote(id);
    if (activeId === id) setActiveId(null);
  }

  function setActiveMode(m: ModeId) {
    if (active) {
      persist(convs.map((c) => (c.id === active.id ? { ...c, mode: m, updatedAt: Date.now() } : c)));
    } else {
      setMode(m);
    }
  }
  function setActiveEffort(id: EffortId) {
    setEffortMenu(false);
    if (active) {
      persist(convs.map((c) => (c.id === active.id ? { ...c, effort: id, updatedAt: Date.now() } : c)));
    } else {
      setEffort(id);
    }
  }

  async function send(text: string, opts?: { verbose?: boolean; mode?: ModeId }) {
    const content = text.trim();
    if (!content || loading) return;

    // Create the conversation on first message.
    let conv = active;
    let list = convs;
    if (!conv) {
      conv = {
        id: uid(),
        title: titleFrom(content),
        mode: opts?.mode ?? curMode,
        effort: curEffort,
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      list = [conv, ...convs];
      setActiveId(conv.id);
    }

    const userMsg: Message = {
      id: uid(),
      role: "user",
      content,
      createdAt: Date.now(),
    };
    const asstMsg: Message = {
      id: uid(),
      role: "assistant",
      content: "",
      createdAt: Date.now(),
    };
    const convId = conv.id;
    const withUser = { ...conv, messages: [...conv.messages, userMsg, asstMsg], updatedAt: Date.now() };
    list = list.map((c) => (c.id === convId ? withUser : c));
    persist(list);
    setInput("");
    setLoading(true);

    const prof = { name: (profile.name || "").trim(), about: (profile.about || "").trim() };
    const payload = {
      effort: withUser.effort,
      mode: withUser.mode,
      messages: [...conv.messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
      verbose: opts?.verbose ?? false,
      ...(prof.name || prof.about ? { profile: prof } : {}),
    };

    const patch = (fields: Partial<Message>) => {
      setConvs((prev) => {
        const next = prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) => (m.id === asstMsg.id ? { ...m, ...fields } : m)),
              }
            : c,
        );
        if (persistRef.current) saveConversations(next);
        return next;
      });
    };

    try {
      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({ error: "Request failed." }));
        patch({ error: data.error || `Error ${resp.status}` });
        refreshPlan(); // reflect a hit daily limit in the meter
        setLoading(false);
        return;
      }
      const mock = resp.headers.get("X-Orbit-Mock") === "1";
      const dec = (v: string | null) => {
        if (!v) return undefined;
        try { return decodeURIComponent(v); } catch { return v; }
      };
      const modelLabel = dec(resp.headers.get("X-Orbit-Model"));
      const routerReason = dec(resp.headers.get("X-Orbit-Reason")) || undefined;
      const saved = Number(resp.headers.get("X-Orbit-Saved") || 0) || 0;
      let citations: { title: string; url: string }[] | undefined;
      const citeRaw = dec(resp.headers.get("X-Orbit-Citations"));
      if (citeRaw) {
        try {
          const parsed = JSON.parse(citeRaw);
          if (Array.isArray(parsed) && parsed.length) citations = parsed;
        } catch {}
      }
      patch({ mock, modelLabel, routerReason, savedTokens: saved, citations });
      if (saved > 0) bumpSaved(saved);

      // Update the daily-usage meter from the response headers (no extra fetch).
      const uUsed = resp.headers.get("X-Orbit-Used");
      const uLimit = resp.headers.get("X-Orbit-Limit");
      const uRem = resp.headers.get("X-Orbit-Remaining");
      const uPlan = resp.headers.get("X-Orbit-Plan");
      if (uUsed && uLimit && uRem) {
        setPlan((p) =>
          p
            ? { ...p, used: Number(uUsed), limit: Number(uLimit), remaining: Number(uRem), plan: uPlan || p.plan }
            : p,
        );
      }

      const reader = resp.body?.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          patch({ content: acc });
        }
      }
      if (!acc.trim()) patch({ content: "(No response received.)" });
    } catch {
      patch({ error: "Network error — please check your connection and try again." });
    } finally {
      setLoading(false);
      schedulePush(); // sync the finished exchange (no-op when sync is off)
    }
  }

  function retryLast() {
    if (!active) return;
    const msgs = active.messages;
    const lastUser = [...msgs].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    // drop the trailing assistant message(s) after the last user message
    const idx = msgs.lastIndexOf(lastUser);
    const trimmed = { ...active, messages: msgs.slice(0, idx) };
    persist(convs.map((c) => (c.id === active.id ? trimmed : c)));
    // re-send after state settles
    setTimeout(() => send(lastUser.content), 30);
  }

  function insertSkill(skill: Skill) {
    const text = applySkill(skill, input);
    setInput(text);
    // Select the part to fill in, so typing replaces it.
    setTimeout(() => {
      const at = text.indexOf(SKILL_BLANK);
      taRef.current?.focus();
      if (at >= 0) taRef.current?.setSelectionRange(at, at + SKILL_BLANK.length);
    }, 0);
  }

  // Arriving from another page: /chat#study opens that mode, and a question typed on the
  // home page is sent straight away.
  useEffect(() => {
    const wanted = MODE_LIST.find((m) => `#${m.id}` === window.location.hash)?.id;
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    const asked = takeOver();
    const start = asked?.mode ?? wanted;
    if (start) setMode(start);
    if (asked) send(asked.text, { mode: start });
    // Typed before this page's code arrived.
    else if (taRef.current?.value) setInput(taRef.current.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The box grows with what's typed.
  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  function expandLast() {
    if (!active) return;
    const msgs = active.messages;
    const lastUser = [...msgs].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const idx = msgs.lastIndexOf(lastUser);
    const trimmed = { ...active, messages: msgs.slice(0, idx) };
    persist(convs.map((c) => (c.id === active.id ? trimmed : c)));
    setTimeout(() => send(lastUser.content, { verbose: true }), 30);
  }

  const modeObj = getMode(curMode);
  const effortObj = getEffort(curEffort);
  const level = EFFORT_TIERS.findIndex((t) => t.id === effortObj.id) + 1;
  const empty = messages.length === 0;
  const quiet = "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-night-soft hover:text-white";

  return (
    <div className="flex h-dvh overflow-hidden bg-paper-raised">
      {/* Sidebar */}
      <aside
        className={`on-night fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-night text-white transition-transform lg:visible lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-5">
          <a href="/" aria-label="Orbit home"><OrbitWordmark /></a>
          <button className="-mr-2 rounded-lg p-2 text-night-text hover:text-white lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3">
          <button className="btn-night w-full justify-start" onClick={startNew}>
            <Plus className="h-4 w-4" /> New chat
          </button>
        </div>

        <div className="mt-5 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-color:#31437c_transparent]">
          {convs.length === 0 ? (
            <p className="px-2 text-sm text-night-text">
              Your chats will appear here.{" "}
              {signedIn
                ? syncOn ? "They follow you to your other devices." : "They're saved on this device."
                : "Sign in to keep them. Without that, they go when you close this tab."}
            </p>
          ) : (
            <ul className="space-y-0.5" aria-label="Your chats">
              {convs.map((c) => {
                const Icon = MODE_ICON[c.mode];
                const on = c.id === activeId;
                return (
                  <li key={c.id} className={`group flex items-center rounded-lg text-sm ${on ? "bg-night-soft text-white" : "text-night-text hover:bg-night-soft/60 hover:text-white"}`}>
                    <button className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left" aria-current={on || undefined} onClick={() => { setActiveId(c.id); setSidebarOpen(false); }}>
                      <Icon className="h-4 w-4 shrink-0 opacity-70" />
                      <span className="truncate">{c.title}</span>
                    </button>
                    <button className="mr-1 shrink-0 rounded-md p-1.5 text-night-text hover:text-white focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100" onClick={() => deleteConv(c.id)} aria-label={`Delete chat: ${c.title}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-night-line px-3 py-3 text-sm text-night-text">
          <button onClick={() => setPersonalizeOpen(true)} className={quiet}>
            <UserRound className="h-4 w-4 shrink-0" /> {profile.name || profile.about ? "Orbit knows about you" : "Tell Orbit about you"}
          </button>
          <button onClick={() => setWaitlistModel("any")} className={quiet}>
            <Lock className="h-4 w-4 shrink-0" /> Want GPT or Claude? Join the list
          </button>
          <div className="mt-2 space-y-0.5 px-2 text-xs">
            {status && !status.modelConnected && <p>Sample mode: no AI is connected, so replies are samples.</p>}
            <p>
              {signedIn ? (syncOn ? "Chats are saved to your account." : "Chats are saved on this device.")
                : signedIn === false ? "Chats aren't saved. Sign in to keep them."
                : signInUnknown ? "Couldn't check your sign-in. Reload to save chats." : ""}
            </p>
            {savedTotal > 0 && <p title="Orbit trims old messages and answers simple greetings itself">About {savedTotal.toLocaleString()} tokens saved so far.</p>}
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 px-3 sm:px-5">
          <button className="rounded-lg p-2 text-ink-soft hover:bg-paper-sunk lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink-soft">{active?.title}</p>
          {/* Shown only when daily limits are switched on; the free launch has none. */}
          {plan && plan.metered && plan.limit > 0 && status?.modelConnected && (
            <a href="/pricing" className="hidden text-xs text-ink-soft hover:text-ink sm:block" title={`${plan.used} of ${plan.limit} daily messages used on the ${plan.planName} plan`}>
              {Math.max(0, plan.remaining)} of {plan.limit} left today
            </a>
          )}
          {!empty && <button className="btn-ghost px-3 lg:hidden" onClick={startNew} aria-label="New chat"><Plus className="h-5 w-5" /></button>}
          <AuthButton />
        </header>

        {/* The greeting on an empty chat, the conversation after that */}
        <div ref={scrollRef} className={`overflow-y-auto ${empty ? "flex min-h-0 flex-[3] flex-col justify-end" : "flex-1"}`}>
          <div className="mx-auto w-full max-w-3xl px-4 pb-6 pt-2 sm:px-6">
            {empty ? (
              <div className="animate-rise pt-2 text-center">
                <OrbitMark className="mx-auto h-14 w-14 text-ink" />
                <h1 className="display mt-4 text-3xl leading-tight text-ink sm:text-[2.6rem]">{profile.name ? `Hi ${profile.name}, how can Orbit help?` : "How can Orbit help?"}</h1>
                <p className="mt-2 text-ink-soft">{modeObj.tagline}</p>
                {status && !status.modelConnected && <p className="mt-2 text-sm text-ink-soft">No AI is connected on this server yet, so replies are marked as samples.</p>}
              </div>
            ) : (
              <div className="space-y-8" aria-live="polite">
                {messages.map((m) => (
                  <Bubble key={m.id} msg={m} waiting={loading && m === messages[messages.length - 1] && !m.content && !m.error} onRetry={retryLast} onExpand={expandLast} />
                ))}
              </div>
            )}
            {curMode === "research" && status && !status.searchConnected && (
              <p className="mt-6 flex items-start gap-2 rounded-xl bg-sun-50 px-4 py-3 text-sm text-sun-700">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                Web search isn&apos;t switched on for this server, so Research answers come from what the AI already knows and have no sources.
              </p>
            )}
          </div>
        </div>

        {/* Composer: one element in both layouts, so typing is never interrupted */}
        <div className="shrink-0 px-3 pb-3 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            <div className="rounded-3xl border border-line bg-paper-raised p-2.5 shadow-lift transition-colors focus-within:border-beam-300">
              <textarea
                ref={taRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                aria-label="Message"
                placeholder={PLACEHOLDER[curMode]}
                className="block max-h-52 min-h-[3rem] w-full resize-none bg-transparent px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:outline-none"
              />
              <div className="mt-1 flex items-center gap-1">
                <div role="radiogroup" aria-label="Mode" className="flex min-w-0 items-center gap-0.5">
                  {MODE_LIST.map((m) => {
                    const Icon = MODE_ICON[m.id];
                    const on = curMode === m.id;
                    return (
                      <button key={m.id} type="button" role="radio" aria-checked={on} aria-label={m.name} title={`${m.name}: ${m.tagline}`} onClick={() => setActiveMode(m.id)}
                        className={`flex items-center gap-1.5 rounded-xl px-2 py-2 text-sm font-medium transition-colors sm:px-2.5 ${on ? ACCENT[m.id] : "text-ink-soft hover:bg-paper-sunk hover:text-ink"}`}>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className={on ? "max-[379px]:hidden" : "hidden sm:inline"}>{m.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1" />

                {/* How hard Orbit thinks. Orbit picks the model; its name is never shown. */}
                <div className="relative">
                  <button type="button" className="flex items-center gap-1 rounded-xl px-1.5 py-2 text-sm font-medium text-ink-soft sm:gap-1.5 sm:px-2 transition-colors hover:bg-paper-sunk hover:text-ink"
                    onClick={() => setEffortMenu((v) => !v)} aria-haspopup="menu" aria-expanded={effortMenu} aria-label={`How hard Orbit thinks: ${effortObj.name}`}>
                    <EffortMark small rings={level} className="h-6 w-6 text-beam-500" />
                    {effortObj.name}
                    <ChevronDown className="hidden h-4 w-4 sm:block" />
                  </button>
                  {effortMenu && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setEffortMenu(false)} />
                      <div role="menu" aria-label="How hard Orbit thinks" className={`absolute right-[-3.25rem] z-20 w-[19.5rem] overflow-y-auto rounded-2xl border border-line bg-paper-raised p-1.5 shadow-lift sm:right-0 ${empty ? "top-full mt-2 max-h-[42dvh]" : "bottom-full mb-2 max-h-[60dvh]"}`}>
                        {EFFORT_TIERS.map((t, i) => {
                          const on = t.id === effortObj.id;
                          // Locked only when limits are on and this level isn't in the plan.
                          const locked = !!plan && !!plan.metered && !plan.allowedEfforts.includes(t.id);
                          return (
                            <button key={t.id} type="button" role="menuitemradio" aria-checked={on}
                              onClick={() => { if (locked) { setEffortMenu(false); window.location.href = "/pricing"; } else setActiveEffort(t.id); }}
                              className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-paper ${on ? "bg-beam-50" : ""}`}>
                              <EffortMark rings={i + 1} className="mt-0.5 h-7 w-7 shrink-0 text-beam-500" />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                                  {t.name}
                                  {on && <Check className="h-4 w-4 text-beam-500" />}
                                  {locked && <span className="rounded-full bg-sun-100 px-2 text-xs text-sun-700">Pro</span>}
                                </span>
                                <span className="block text-xs text-ink-soft">{t.blurb}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <button type="button" className="btn-primary h-10 w-10 shrink-0 rounded-full p-0" onClick={() => send(input)} disabled={loading || !input.trim()} aria-label="Send">
                  <ArrowUp className="h-5 w-5" />
                </button>
              </div>
            </div>
            {!empty && <p className="mt-2 text-center text-xs text-ink-faint">Orbit can make mistakes, so check important information.</p>}
          </div>
        </div>

        {empty && (
          <div className="flex min-h-0 flex-[4] flex-col overflow-y-auto px-3 pb-3 sm:px-6">
            <Ideas mode={curMode} onPick={(s) => send(s)} onSkill={insertSkill} />
            <p className="mt-auto pt-6 text-center text-xs text-ink-faint">Orbit can make mistakes, so check important information. It runs on several open AI models.</p>
          </div>
        )}
      </main>

      {waitlistModel !== null && (
        <WaitlistModal model={waitlistModel} onClose={() => setWaitlistModel(null)} />
      )}

      {personalizeOpen && (
        <PersonalizeModal
          initial={profile}
          onSave={(p) => { saveProfile(p); setPersonalizeOpen(false); }}
          onClose={() => setPersonalizeOpen(false)}
        />
      )}
    </div>
  );
}

function PersonalizeModal({
  initial,
  onSave,
  onClose,
}: {
  initial: Profile;
  onSave: (p: Profile) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial.name || "");
  const [about, setAbout] = useState(initial.about || "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSave({ name: name.slice(0, 80), about: about.slice(0, 600) });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-line bg-paper-raised p-6 shadow-lift">
        <button onClick={onClose} className="absolute right-3 top-3 text-ink-faint hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
        <h3 className="display text-2xl text-ink">Help Orbit get to know you</h3>
        <p className="mt-1.5 text-sm text-ink-soft">
          Optional. Orbit will greet you by name and tailor its answers to you. Saved in this
          browser and sent with your messages to the AI that answers them.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-soft">What should Orbit call you?</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya"
              maxLength={80}
              className="field w-full"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-soft">
              A little about you <span className="text-ink-faint">(what you do, how you like answers)</span>
            </label>
            <textarea
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              rows={4}
              maxLength={600}
              placeholder="I'm a 2nd-year engineering student. Explain things simply with examples, and keep answers short unless I ask for detail."
              className="field w-full resize-none"
            />
            <p className="mt-1 text-right text-xs text-ink-faint">{about.length}/600</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setName(""); setAbout(""); }}
              className="btn-ghost justify-center px-4"
            >
              Clear
            </button>
            <button type="submit" className="btn-primary flex-1 justify-center">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WaitlistModal({ model, onClose }: { model: string; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      const r = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, model }),
      });
      const data = await r.json().catch(() => ({ ok: false }));
      if (r.ok && data.ok) { setState("done"); }
      else { setState("error"); setMsg(data.error || "Something went wrong."); }
    } catch {
      setState("error"); setMsg("Network error — please try again.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl border border-line bg-paper-raised p-6 shadow-lift">
        <button onClick={onClose} className="absolute right-3 top-3 text-ink-faint hover:text-ink">
          <X className="h-5 w-5" />
        </button>
        {state === "done" ? (
          <div className="text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-sage-50 text-sage-600">
              <Check className="h-6 w-6" />
            </div>
            <h3 className="display text-2xl text-ink">You&apos;re on the list!</h3>
            <p className="mt-2 text-sm text-ink-soft">
              We&apos;ll let you know if we add {model === "any" ? "premium models" : model}. Thanks for the interest!
            </p>
            <button onClick={onClose} className="btn-primary mt-5 w-full justify-center">Done</button>
          </div>
        ) : (
          <>
            <h3 className="display text-2xl text-ink">
              Want {model === "any" ? "GPT, Claude and more" : model}?
            </h3>
            <p className="mt-1.5 text-sm text-ink-soft">
              These cost money to run, so Orbit is counting who wants them first. Leave your email and
              we&apos;ll write when they&apos;re here.
            </p>
            <form onSubmit={submit} className="mt-4 space-y-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field w-full"
                autoFocus
              />
              {state === "error" && <p className="text-xs text-stop-700">{msg}</p>}
              <button
                type="submit"
                disabled={state === "sending"}
                className="btn-primary w-full justify-center disabled:opacity-60"
              >
                {state === "sending" ? "Joining…" : "Join the waitlist"}
              </button>
            </form>
            <p className="mt-2.5 text-center text-xs text-ink-faint">
              No spam. Just one email if it launches.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Ways to begin: tasks that set up the message for you, then whole questions to send. */
function Ideas({ mode, onPick, onSkill }: { mode: ModeId; onPick: (s: string) => void; onSkill: (s: Skill) => void }) {
  const skills = SKILLS.filter((s) => s.modes.includes(mode));
  return (
    <div className="mx-auto w-full max-w-3xl pt-1">
      {skills.length > 0 && (
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
          {skills.map((s) => (
            <button key={s.id} type="button" onClick={() => onSkill(s)} className="chip shrink-0 py-1.5 text-sm transition-colors hover:border-beam-300 hover:bg-beam-50 hover:text-ink">
              <s.icon className="h-4 w-4 text-ink-faint" /> {s.label}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-4 grid sm:grid-cols-2 sm:gap-x-6">
        {getMode(mode).starters.map((s) => (
          <li key={s} className="border-b border-line">
            <button type="button" onClick={() => onPick(s)} className="w-full rounded-lg px-2 py-3 text-left text-sm text-ink-soft transition-colors hover:bg-paper hover:text-ink">{s}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bubble({ msg, waiting, onRetry, onExpand }: { msg: Message; waiting: boolean; onRetry: () => void; onExpand: () => void }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard?.writeText(msg.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }

  if (msg.role === "user") {
    return <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-beam-100 px-4 py-2.5 text-base text-ink">{msg.content}</div>;
  }

  if (waiting) {
    return (
      <div role="status" className="relative h-8 w-8">
        <span className="absolute inset-[11px] rounded-full bg-sun-500" />
        <span className="absolute inset-0 animate-[spin_1.1s_linear_infinite] rounded-full border border-line"><span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-beam-500" /></span>
        <span className="sr-only">Orbit is thinking</span>
      </div>
    );
  }

  const action = "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-paper-sunk hover:text-ink";
  return (
    <div className="min-w-0">
      {msg.mock && <p className="mb-2 w-fit rounded-full bg-sun-100 px-3 py-0.5 text-xs font-medium text-sun-700">Sample reply, not a real answer</p>}
      {msg.error ? (
        <div role="alert" className="rounded-xl bg-stop-50 px-4 py-3 text-sm text-stop-700">
          {msg.error}
          <button onClick={onRetry} className="mt-2 flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline"><RotateCcw className="h-4 w-4" /> Try again</button>
        </div>
      ) : (
        <ChatMarkdown text={msg.content} />
      )}

      {!msg.error && !!msg.citations?.length && (
        <div className="mt-5 border-l-2 border-sky-300 pl-4">
          <p className="text-sm font-semibold text-ink">Sources</p>
          <ol className="mt-1 space-y-1 text-sm">
            {msg.citations.map((c, i) => (
              <li key={i} className="flex gap-2">
                <span className="shrink-0 text-ink-faint">[{i + 1}]</span>
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="truncate text-sky-700 hover:underline" title={c.url}>{c.title || c.url}</a>
              </li>
            ))}
          </ol>
        </div>
      )}

      {!msg.error && msg.content && (
        <div className="-ml-2 mt-3 flex flex-wrap items-center gap-1 text-xs text-ink-faint">
          <button onClick={copy} className={action}>{copied ? <Check className="h-4 w-4 text-sage-500" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}</button>
          <button onClick={onExpand} className={action}><Maximize2 className="h-4 w-4" /> More detail</button>
          {msg.modelLabel && <span className="truncate px-2" title={msg.routerReason}>{msg.modelLabel}</span>}
        </div>
      )}
    </div>
  );
}
