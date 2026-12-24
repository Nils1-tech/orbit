"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  SendHorizonal,
  Menu,
  X,
  Search,
  GraduationCap,
  PencilLine,
  ChevronDown,
  Check,
  Copy,
  RotateCcw,
  CircleDot,
  CircleDashed,
  Info,
  Zap,
  Gauge,
  Brain,
  Rocket,
  Lock,
  Maximize2,
  Wand2,
  RefreshCw,
  Code2,
  UserRound,
} from "lucide-react";
import { OrbitMark, OrbitWordmark } from "@/components/Logo";
import AuthButton from "@/components/AuthButton";
import { MODE_LIST, getMode } from "@/lib/modes";
import { EFFORT_TIERS, getEffort, DEFAULT_EFFORT, type EffortId } from "@/lib/models";
import { SKILLS, applySkill, type Skill } from "@/lib/skills";
import type { Conversation, Message, ModeId, Profile } from "@/lib/types";
import { loadConversations, saveConversations, clearConversations, uid, titleFrom } from "@/lib/store";
import { fetchRemote, pushRemote, deleteRemote, mergeConversations } from "@/lib/sync";
import { checkSignIn } from "@/lib/session";

const SAVED_KEY = "orbit.savedTokens.v1";
const PROFILE_KEY = "orbit.profile.v1";

const MODE_ICON: Record<ModeId, React.ComponentType<{ className?: string }>> = {
  everyday: PencilLine,
  research: Search,
  study: GraduationCap,
  code: Code2,
};

// Each effort level gets its own icon. The model behind it is never shown.
const EFFORT_ICON: Record<EffortId, React.ComponentType<{ className?: string }>> = {
  quick: Zap,
  balanced: Gauge,
  smart: Brain,
  max: Rocket,
};

// Explicit class maps so Tailwind keeps these in the build (no dynamic strings).
const ACCENT: Record<
  ModeId,
  { active: string; dot: string; ring: string; soft: string }
> = {
  everyday: {
    active: "bg-clay-500 text-white",
    dot: "text-clay-500",
    ring: "focus:ring-clay-100",
    soft: "bg-clay-50 text-clay-700 border-clay-100",
  },
  research: {
    active: "bg-sky-500 text-white",
    dot: "text-sky-500",
    ring: "focus:ring-sky-100",
    soft: "bg-sky-100 text-sky-700 border-sky-300/40",
  },
  study: {
    active: "bg-sage-500 text-white",
    dot: "text-sage-500",
    ring: "focus:ring-sage-100",
    soft: "bg-sage-100 text-sage-700 border-sage-300/40",
  },
  code: {
    active: "bg-ink text-white",
    dot: "text-ink",
    ring: "focus:ring-ink/10",
    soft: "bg-paper-sunk text-ink border-line",
  },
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
  // True when the sign-in check couldn't get a clear answer (saved chats are left alone).
  const [signCheckFailed, setSignCheckFailed] = useState(false);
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
  //  • Couldn't tell (network error, server error) → leave this device's saved
  //    chats exactly as they are. A failed check is NOT a sign-out.
  useEffect(() => {
    (async () => {
      const { status: st, signIn } = await checkSignIn();
      setStatus(st || { modelConnected: false, searchConnected: false });

      if (signIn === "unknown") {
        // Don't load-and-save and don't wipe: stored chats stay untouched until a
        // later visit can confirm who is signed in. This chat isn't saved meanwhile.
        persistRef.current = false;
        setSignCheckFailed(true);
        return;
      }

      const signed = signIn === "signed-in";
      setSignedIn(signed);

      if (!signed) {
        // Not signed in → keep nothing on this device.
        persistRef.current = false;
        clearConversations();
        return;
      }

      // Signed in → persist on this device.
      persistRef.current = true;
      const local = loadConversations();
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

  async function send(text: string, opts?: { verbose?: boolean }) {
    const content = text.trim();
    if (!content || loading) return;

    // Create the conversation on first message.
    let conv = active;
    let list = convs;
    if (!conv) {
      conv = {
        id: uid(),
        title: titleFrom(content),
        mode: curMode,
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
    setInput((prev) => applySkill(skill, prev));
    taRef.current?.focus();
  }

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
  const EffortIcon = EFFORT_ICON[effortObj.id];
  const accent = ACCENT[curMode];

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-paper-raised/95 backdrop-blur transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <a href="/" aria-label="Orbit home">
            <OrbitWordmark />
          </a>
          <button className="btn-ghost p-1.5 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3">
          <button className="btn-primary w-full" onClick={startNew}>
            <Plus className="h-4 w-4" /> New conversation
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto px-2 pb-4">
          <p className="px-2 pb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
            History
          </p>
          {convs.length === 0 && (
            <p className="px-2 py-6 text-sm text-ink-faint">
              Your conversations will appear here.{" "}
              {signCheckFailed
                ? "Orbit couldn't check your sign-in just now, so this chat isn't being saved. Any chats already saved on this device are safe — reload to try again."
                : signedIn
                ? syncOn
                  ? "They sync across your devices."
                  : "They're saved to your account."
                : "Sign in to save them — otherwise this chat isn't kept."}
            </p>
          )}
          <ul className="space-y-0.5">
            {convs.map((c) => {
              const Icon = MODE_ICON[c.mode];
              const activeRow = c.id === activeId;
              return (
                <li key={c.id}>
                  <div
                    className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm ${
                      activeRow ? "bg-paper-sunk text-ink" : "text-ink-soft hover:bg-paper-sunk/60"
                    }`}
                  >
                    <button
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      onClick={() => {
                        setActiveId(c.id);
                        setSidebarOpen(false);
                      }}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${ACCENT[c.mode].dot}`} />
                      <span className="truncate">{c.title}</span>
                    </button>
                    <button
                      className="shrink-0 rounded-lg p-1 text-ink-faint opacity-0 transition hover:bg-paper hover:text-clay-600 group-hover:opacity-100"
                      onClick={() => deleteConv(c.id)}
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-line px-4 py-3 text-xs text-ink-faint">
          <div className="flex items-center gap-1.5">
            {status?.modelConnected ? (
              <>
                <CircleDot className="h-3.5 w-3.5 text-sage-500" /> Orbit is online
              </>
            ) : (
              <>
                <CircleDashed className="h-3.5 w-3.5 text-ink-faint" /> Sample mode (no model key)
              </>
            )}
          </div>
          {signCheckFailed ? (
            <div className="mt-1 flex items-center gap-1.5 text-ink-faint">
              <CircleDashed className="h-3.5 w-3.5" /> Couldn&apos;t check sign-in — saved chats are safe, reload to retry
            </div>
          ) : signedIn ? (
            <div className="mt-1 flex items-center gap-1.5 text-sage-600">
              <RefreshCw className="h-3.5 w-3.5" />
              {syncOn ? "Synced across your devices" : "Saved to your account"}
            </div>
          ) : signedIn === false ? (
            <div className="mt-1 flex items-center gap-1.5 text-ink-faint">
              <CircleDashed className="h-3.5 w-3.5" /> Not saved — sign in to keep your chats
            </div>
          ) : null}
          <button
            onClick={() => setPersonalizeOpen(true)}
            className="mt-2 flex w-full items-center gap-1.5 text-ink-soft transition hover:text-ink"
          >
            <UserRound className="h-3.5 w-3.5" />
            {profile.name || profile.about ? (
              <>Personalise · <span className="text-sage-600">on</span></>
            ) : (
              <>Personalise Orbit</>
            )}
          </button>
          <button
            onClick={() => setWaitlistModel("any")}
            className="mt-2 inline-flex items-center gap-1.5 text-clay-600 transition hover:text-clay-700"
          >
            <Lock className="h-3.5 w-3.5" /> Want GPT-4 / Claude? Join the waitlist
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-ink/20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center gap-2 border-b border-line bg-paper/80 px-3 py-2.5 backdrop-blur sm:px-5">
          <button className="btn-ghost p-1.5 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>

          {/* Mode switcher */}
          <div className="flex items-center gap-1 rounded-xl bg-paper-sunk p-1">
            {MODE_LIST.map((m) => {
              const Icon = MODE_ICON[m.id];
              const on = curMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setActiveMode(m.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                    on ? ACCENT[m.id].active : "text-ink-soft hover:text-ink"
                  }`}
                  title={m.tagline}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{m.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1" />

          {/* Daily usage meter — only when metering is on (free-for-all launch hides it). */}
          {plan && plan.metered && plan.limit > 0 && status?.modelConnected && (
            <a
              href="/pricing"
              className={`mr-2 hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                plan.remaining <= 3
                  ? "border-clay-300 bg-clay-50 text-clay-700"
                  : "border-line bg-paper text-ink-soft hover:bg-paper-sunk"
              }`}
              title={`${plan.used} of ${plan.limit} daily messages used · ${plan.planName} plan`}
            >
              {Math.max(0, plan.remaining)}/{plan.limit} left today
            </a>
          )}

          {/* Smart savings meter */}
          {savedTotal > 0 && (
            <span
              className="mr-2 hidden items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-2.5 py-1 text-xs font-medium text-sage-700 sm:inline-flex"
              title="Tokens Orbit saved by trimming old context and answering concisely"
            >
              <Zap className="h-3.5 w-3.5" />
              Saved ~{savedTotal.toLocaleString()} tokens
            </span>
          )}

          {/* Effort dial — the ONLY control. Orbit picks the model for the level. */}
          <div className="relative">
            <button
              className="btn-outline py-2 text-sm"
              onClick={() => setEffortMenu((v) => !v)}
              title="How hard should Orbit think? It picks the best model for you."
            >
              <EffortIcon className="h-4 w-4 text-clay-500" />
              <span className="hidden text-ink-faint sm:inline">Effort:</span>
              <span>{effortObj.name}</span>
              <ChevronDown className="h-4 w-4 text-ink-faint" />
            </button>
            {effortMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setEffortMenu(false)} />
                <div className="absolute right-0 z-20 mt-2 w-80 overflow-hidden rounded-2xl border border-line bg-paper-raised shadow-lift">
                  <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Effort — Orbit picks the best model
                  </p>
                  <div className="p-1.5">
                    {EFFORT_TIERS.map((t) => {
                      const Icon = EFFORT_ICON[t.id];
                      const on = t.id === effortObj.id;
                      // Locked only when metering is on AND this level isn't in the plan.
                      // Free-for-all launch (metered off) → nothing is locked.
                      const locked = !!plan && !!plan.metered && !plan.allowedEfforts.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          onClick={() => {
                            if (locked) {
                              setEffortMenu(false);
                              window.location.href = "/pricing";
                            } else {
                              setActiveEffort(t.id);
                            }
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-paper-sunk ${
                            on ? "bg-paper-sunk" : ""
                          }`}
                        >
                          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-paper">
                            <Icon className={`h-4 w-4 ${locked ? "text-ink-faint" : "text-clay-500"}`} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="text-sm font-semibold text-ink">{t.name}</span>
                              {on && <Check className="h-4 w-4 text-sage-500" />}
                              {locked && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-clay-300 bg-clay-50 px-1.5 py-0.5 text-[10px] font-semibold text-clay-700">
                                  <Lock className="h-2.5 w-2.5" /> Pro
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{t.blurb}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="border-t border-line px-4 py-2.5 text-[11px] leading-snug text-ink-faint">
                    Higher effort = a stronger model and better answers, but more tokens.
                    Orbit auto-selects the best available model for each level.
                    {plan?.metered && plan?.plan === "free" && (
                      <>
                        {" "}
                        <a href="/pricing" className="font-medium text-clay-600 hover:underline">
                          Unlock Max with Pro →
                        </a>
                      </>
                    )}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Optional account — appears only when login is configured */}
          <AuthButton />
        </header>

        {/* Conversation / empty state */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
            {curMode === "research" && status && !status.searchConnected && (
              <div className={`mb-5 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${ACCENT.research.soft}`}>
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Live web search isn&apos;t connected on this server yet, so Research answers use the
                  model&apos;s own knowledge and won&apos;t include sources. Add Google Custom Search
                  (GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX) or a Tavily key to turn on real citations.
                </span>
              </div>
            )}

            {messages.length === 0 ? (
              <EmptyState mode={curMode} onPick={(s) => send(s)} connected={!!status?.modelConnected} onSkill={insertSkill} />
            ) : (
              <div className="space-y-5">
                {messages.map((m) => (
                  <Bubble key={m.id} msg={m} onRetry={retryLast} onExpand={expandLast} />
                ))}
                {loading && messages[messages.length - 1]?.content === "" && (
                  <div className="flex items-center gap-1.5 pl-11 text-ink-faint">
                    <span className="h-2 w-2 animate-blink rounded-full bg-clay-400" />
                    <span className="h-2 w-2 animate-blink rounded-full bg-clay-400" style={{ animationDelay: "0.2s" }} />
                    <span className="h-2 w-2 animate-blink rounded-full bg-clay-400" style={{ animationDelay: "0.4s" }} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-line bg-paper/80 px-3 py-3 backdrop-blur sm:px-5">
          <div className="mx-auto w-full max-w-3xl">
            <div className={`flex items-end gap-2 rounded-2xl border border-line bg-paper-raised p-2 shadow-soft focus-within:ring-2 ${accent.ring}`}>
              <textarea
                ref={taRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                placeholder={`Message Orbit · ${modeObj.name} mode`}
                className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
              />
              <button
                className="btn-primary h-10 w-10 shrink-0 rounded-xl p-0"
                onClick={() => send(input)}
                disabled={loading || !input.trim()}
                aria-label="Send"
              >
                <SendHorizonal className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-ink-faint">
              Orbit can make mistakes — please check important info. Orbit runs on a blend of leading open AI models.
            </p>
          </div>
        </div>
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
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-line bg-paper-raised p-6 shadow-lift">
        <button onClick={onClose} className="absolute right-3 top-3 text-ink-faint hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
        <div className="mb-1 inline-flex items-center gap-1.5 text-sage-600">
          <UserRound className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-wide">Personalise</span>
        </div>
        <h3 className="font-serif text-xl text-ink">Help Orbit get to know you</h3>
        <p className="mt-1.5 text-sm text-ink-soft">
          Optional. Orbit will greet you by name and tailor its answers to you. Saved on this device only —
          never shared.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-soft">What should Orbit call you?</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Nilesh"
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
              placeholder="e.g. I'm a 2nd-year engineering student. Explain things simply with examples, and keep answers short unless I ask for detail."
              className="field w-full resize-none"
            />
            <p className="mt-1 text-right text-[11px] text-ink-faint">{about.length}/600</p>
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
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl border border-line bg-paper-raised p-6 shadow-lift">
        <button onClick={onClose} className="absolute right-3 top-3 text-ink-faint hover:text-ink">
          <X className="h-5 w-5" />
        </button>
        {state === "done" ? (
          <div className="text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-sage-50 text-sage-600">
              <Check className="h-6 w-6" />
            </div>
            <h3 className="font-serif text-xl text-ink">You&apos;re on the list!</h3>
            <p className="mt-2 text-sm text-ink-soft">
              We&apos;ll let you know if we add {model === "any" ? "premium models" : model}. Thanks for the interest!
            </p>
            <button onClick={onClose} className="btn-primary mt-5 w-full justify-center">Done</button>
          </div>
        ) : (
          <>
            <div className="mb-1 inline-flex items-center gap-1.5 text-clay-600">
              <Lock className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wide">Premium models</span>
            </div>
            <h3 className="font-serif text-xl text-ink">
              Want {model === "any" ? "GPT-4, Claude & more" : model}?
            </h3>
            <p className="mt-1.5 text-sm text-ink-soft">
              Premium models aren&apos;t free to run, so we&apos;re gauging interest first. Leave your email and
              we&apos;ll tell you when they&apos;re available.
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
              {state === "error" && <p className="text-xs text-clay-600">{msg}</p>}
              <button
                type="submit"
                disabled={state === "sending"}
                className="btn-primary w-full justify-center disabled:opacity-60"
              >
                {state === "sending" ? "Joining…" : "Join the waitlist"}
              </button>
            </form>
            <p className="mt-2.5 text-center text-[11px] text-ink-faint">
              No spam. Just one email if it launches.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function EmptyState({
  mode,
  onPick,
  connected,
  onSkill,
}: {
  mode: ModeId;
  onPick: (s: string) => void;
  connected: boolean;
  onSkill: (s: Skill) => void;
}) {
  const m = getMode(mode);
  const Icon = MODE_ICON[mode];
  return (
    <div className="animate-fade-up py-8 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-paper-raised shadow-soft">
        <OrbitMark className="h-8 w-8" />
      </div>
      <h1 className="font-serif text-2xl text-ink sm:text-3xl">How can Orbit help?</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
        <span className="inline-flex items-center gap-1.5 align-middle">
          <Icon className={`h-4 w-4 ${ACCENT[mode].dot}`} /> <strong className="font-medium">{m.name}</strong>
        </span>{" "}
        — {m.tagline}
      </p>
      {connected && (
        <p className="mx-auto mt-2 text-xs text-ink-faint">
          Free to use · no sign-in needed · your chats stay on this device
        </p>
      )}
      {!connected && (
        <p className="mx-auto mt-3 max-w-md text-xs text-ink-faint">
          Note: no model is connected, so replies are clearly-labeled samples until a provider key is added.
        </p>
      )}

      <div className="mx-auto mt-7 grid max-w-2xl gap-3 sm:grid-cols-2">
        {m.starters.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="card px-4 py-3.5 text-left text-sm text-ink-soft transition hover:-translate-y-0.5 hover:text-ink hover:shadow-lift"
          >
            {s}
          </button>
        ))}
      </div>

      {/* One-tap task skills */}
      <div className="mx-auto mt-7 max-w-2xl">
        <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-medium text-ink-faint">
          <Wand2 className="h-3.5 w-3.5" /> Quick skills — one tap sets up the prompt
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {SKILLS.map((s) => (
            <button
              key={s.id}
              onClick={() => onSkill(s)}
              className="chip gap-1 border-line bg-paper-raised px-2.5 py-1.5 text-xs text-ink-soft transition hover:text-ink hover:shadow-soft"
            >
              <span>{s.icon}</span> {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Split assistant text into prose + fenced ``` code ``` blocks.
   Handles an unclosed trailing fence too, so code renders nicely mid-stream. */
type Seg = { type: "code" | "text"; content: string; lang?: string };
function parseSegments(text: string): Seg[] {
  const out: Seg[] = [];
  const re = /```([^\n`]*)\n?([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ type: "text", content: text.slice(last, m.index) });
    out.push({ type: "code", lang: (m[1] || "").trim(), content: m[2].replace(/\n$/, "") });
    last = re.lastIndex;
  }
  const tail = text.slice(last);
  const open = tail.indexOf("```");
  if (open >= 0) {
    if (open > 0) out.push({ type: "text", content: tail.slice(0, open) });
    const after = tail.slice(open + 3);
    const nl = after.indexOf("\n");
    out.push({
      type: "code",
      lang: (nl >= 0 ? after.slice(0, nl) : after).trim(),
      content: nl >= 0 ? after.slice(nl + 1) : "",
    });
  } else if (tail) {
    out.push({ type: "text", content: tail });
  }
  return out;
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }
  return (
    <div className="my-2 overflow-hidden rounded-xl border border-line bg-ink">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wide text-paper/60">
          {lang || "code"}
        </span>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1 text-[11px] text-paper/70 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-3.5 py-3 text-[13px] leading-relaxed text-paper">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

/* Renders assistant content: prose as-is, code in styled copy-able blocks. */
function MessageContent({ text }: { text: string }) {
  const segs = parseSegments(text);
  return (
    <div className="text-sm leading-relaxed text-ink">
      {segs.map((s, i) => {
        if (s.type === "code") return <CodeBlock key={i} code={s.content} lang={s.lang} />;
        const clean = s.content.replace(/^\n+/, "").replace(/\n+$/, "");
        if (!clean) return null;
        return (
          <span key={i} className="whitespace-pre-wrap">
            {clean}
          </span>
        );
      })}
    </div>
  );
}

function Bubble({ msg, onRetry, onExpand }: { msg: Message; onRetry: () => void; onExpand: () => void }) {
  const [copied, setCopied] = useState(false);
  const isUser = msg.role === "user";

  function copy() {
    navigator.clipboard?.writeText(msg.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-clay-500 px-4 py-2.5 text-sm text-white shadow-soft">
          {msg.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-paper-raised">
        <OrbitMark className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          {msg.mock && (
            <span className="chip border-clay-100 bg-clay-50 text-clay-700">Sample reply</span>
          )}
          {msg.routerReason && (
            <span className="chip inline-flex items-center gap-1 border-sage-200 bg-sage-50 text-sage-700">
              <Zap className="h-3 w-3" /> {msg.routerReason}
            </span>
          )}
        </div>
        {msg.error ? (
          <div className="rounded-xl border border-clay-100 bg-clay-50 px-3.5 py-2.5 text-sm text-clay-700">
            {msg.error}
            <button onClick={onRetry} className="btn-ghost mt-2 px-2 py-1 text-xs text-clay-700">
              <RotateCcw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : (
          <MessageContent text={msg.content} />
        )}

        {!msg.error && !!msg.citations?.length && (
          <div className="mt-3 rounded-xl border border-sky-300 bg-sky-100/50 p-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-700">
              Sources
            </p>
            <ol className="space-y-1">
              {msg.citations.map((c, i) => (
                <li key={i} className="flex gap-1.5 text-xs">
                  <span className="shrink-0 text-ink-faint">[{i + 1}]</span>
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-sky-700 hover:underline"
                    title={c.url}
                  >
                    {c.title || c.url}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        )}

        {!msg.error && msg.content && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-faint">
            <button onClick={copy} className="inline-flex items-center gap-1 hover:text-ink">
              {copied ? <Check className="h-3.5 w-3.5 text-sage-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button onClick={onExpand} className="inline-flex items-center gap-1 hover:text-ink">
              <Maximize2 className="h-3.5 w-3.5" /> Expand
            </button>
            {msg.modelLabel && <span className="truncate">· {msg.modelLabel}</span>}
            {!!msg.savedTokens && msg.savedTokens > 0 && (
              <span className="text-sage-600">· saved ~{msg.savedTokens.toLocaleString()} tokens</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
