"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  SendHorizonal,
  Menu,
  X,
  Sparkles,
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
  Lock,
  Maximize2,
  Wand2,
} from "lucide-react";
import { OrbitMark, OrbitWordmark } from "@/components/Logo";
import { MODE_LIST, getMode } from "@/lib/modes";
import { FREE_MODELS, PAID_MODELS, FAMILY_ORDER, CUSTOM_PREFIX, DEFAULT_MODEL_ID, getModel, makeLiveId } from "@/lib/models";
import { SKILLS, applySkill, type Skill } from "@/lib/skills";
import { rankModels, type Suggestion } from "@/lib/router";
import type { Conversation, Message, ModeId } from "@/lib/types";
import { loadConversations, saveConversations, uid, titleFrom } from "@/lib/store";

const SAVED_KEY = "orbit.savedTokens.v1";

const MODE_ICON: Record<ModeId, React.ComponentType<{ className?: string }>> = {
  everyday: PencilLine,
  research: Search,
  study: GraduationCap,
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
};

export default function Workspace() {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeId>("everyday");
  const [modelId, setModelId] = useState<string>(DEFAULT_MODEL_ID);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelMenu, setModelMenu] = useState(false);
  const [customModel, setCustomModel] = useState("");
  const [savedTotal, setSavedTotal] = useState(0);
  const [waitlistModel, setWaitlistModel] = useState<string | null>(null);
  // Debounced copy of the draft — suggestions read this, so they settle only
  // after the user pauses typing (not mid-word on every keystroke).
  const [deferredInput, setDeferredInput] = useState("");

  useEffect(() => {
    const n = Number(localStorage.getItem(SAVED_KEY) || 0);
    if (!Number.isNaN(n)) setSavedTotal(n);
  }, []);
  const bumpSaved = useCallback((n: number) => {
    setSavedTotal((prev) => {
      const next = prev + n;
      try { localStorage.setItem(SAVED_KEY, String(next)); } catch {}
      return next;
    });
  }, []);
  // Suggestions wait for a typing pause: update deferredInput 600ms after the
  // last keystroke. Clearing the input (e.g. after send) clears it immediately.
  useEffect(() => {
    if (input.trim() === "") { setDeferredInput(""); return; }
    const id = setTimeout(() => setDeferredInput(input), 600);
    return () => clearTimeout(id);
  }, [input]);
  const [status, setStatus] = useState<{ modelConnected: boolean; searchConnected: boolean } | null>(
    null,
  );
  // Live auto-detected models per provider (only models that actually exist now).
  const [liveProviders, setLiveProviders] = useState<
    { provider: string; label: string; models: string[] }[]
  >([]);
  const [liveOpen, setLiveOpen] = useState(false);
  const [liveFilter, setLiveFilter] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Load persisted conversations + backend status once.
  useEffect(() => {
    setConvs(loadConversations());
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ modelConnected: false, searchConnected: false }));
    fetch("/api/models")
      .then((r) => r.json())
      .then((d) => setLiveProviders(Array.isArray(d.providers) ? d.providers : []))
      .catch(() => setLiveProviders([]));
  }, []);

  const active = convs.find((c) => c.id === activeId) || null;
  const messages = active?.messages || [];
  const curMode = active ? active.mode : mode;
  const curModelId = active ? active.modelId : modelId;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, loading]);

  // Escape closes transient overlays.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModelMenu(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const persist = useCallback((next: Conversation[]) => {
    setConvs(next);
    saveConversations(next);
  }, []);

  function startNew() {
    setActiveId(null);
    setSidebarOpen(false);
    setInput("");
    taRef.current?.focus();
  }

  function deleteConv(id: string) {
    const next = convs.filter((c) => c.id !== id);
    persist(next);
    if (activeId === id) setActiveId(null);
  }

  function setActiveMode(m: ModeId) {
    if (active) {
      persist(convs.map((c) => (c.id === active.id ? { ...c, mode: m, updatedAt: Date.now() } : c)));
    } else {
      setMode(m);
    }
  }
  function setActiveModel(id: string) {
    setModelMenu(false);
    if (active) {
      persist(convs.map((c) => (c.id === active.id ? { ...c, modelId: id, updatedAt: Date.now() } : c)));
    } else {
      setModelId(id);
    }
  }

  async function send(text: string, opts?: { verbose?: boolean; modelId?: string }) {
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
        modelId: curModelId,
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

    const payload = {
      modelId: opts?.modelId ?? withUser.modelId,
      mode: withUser.mode,
      messages: [...conv.messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
      verbose: opts?.verbose ?? false,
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
        saveConversations(next);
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
      patch({ mock, modelLabel, routerReason, savedTokens: saved });
      if (saved > 0) bumpSaved(saved);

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
  const modelObj = getModel(curModelId);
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
              Your conversations will appear here. They&apos;re saved on this device for now.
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
                <CircleDot className="h-3.5 w-3.5 text-sage-500" /> Model connected
              </>
            ) : (
              <>
                <CircleDashed className="h-3.5 w-3.5 text-ink-faint" /> Sample mode (no model key)
              </>
            )}
          </div>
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

          {/* Smart savings meter */}
          {savedTotal > 0 && (
            <span
              className="mr-2 hidden items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-2.5 py-1 text-xs font-medium text-sage-700 sm:inline-flex"
              title="Tokens Orbit saved by routing smartly, trimming old context, and answering concisely"
            >
              <Zap className="h-3.5 w-3.5" />
              Saved ~{savedTotal.toLocaleString()} tokens
            </span>
          )}

          {/* Model picker */}
          <div className="relative">
            <button
              className="btn-outline py-2 text-sm"
              onClick={() => setModelMenu((v) => !v)}
            >
              <Sparkles className="h-4 w-4 text-clay-500" />
              <span className="hidden sm:inline">{modelObj.name}</span>
              <span className="chip ml-1 hidden md:inline-flex">{modelObj.tier}</span>
              <ChevronDown className="h-4 w-4 text-ink-faint" />
            </button>
            {modelMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setModelMenu(false)} />
                <div className="absolute right-0 z-20 mt-2 flex max-h-[72vh] w-80 flex-col rounded-2xl border border-line bg-paper-raised shadow-lift">
                  <div className="flex-1 overflow-y-auto p-1.5">
                    <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-sage-700">
                      Free models — no key needed from you
                    </p>
                    {FAMILY_ORDER.map((fam) => {
                      const group = FREE_MODELS.filter((m) => m.family === fam);
                      if (group.length === 0) return null;
                      return (
                        <div key={fam} className="mb-1">
                          <p className="px-3 pb-0.5 pt-1.5 text-[11px] font-medium text-ink-faint">
                            {fam === "Auto" ? "Smart & Auto" : fam}
                          </p>
                          {group.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => setActiveModel(m.id)}
                              className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-paper-sunk"
                            >
                              {m.id === "auto" ? (
                                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-clay-500" />
                              ) : (
                                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-clay-500" />
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-medium text-ink">{m.name}</span>
                                  <span className="chip">{m.tier}</span>
                                  <span className="chip border-sage-200 bg-sage-50 text-sage-700">Free</span>
                                </span>
                                <span className="mt-0.5 block text-xs text-ink-soft">{m.blurb}</span>
                              </span>
                              {m.id === curModelId && <Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-500" />}
                            </button>
                          ))}
                        </div>
                      );
                    })}

                    {/* Live — every model the configured providers actually serve now
                        (auto-detected via each provider's /models). Guaranteed to work. */}
                    {liveProviders.length > 0 && (
                      <div className="mt-2 border-t border-line pt-2">
                        <button
                          onClick={() => setLiveOpen((v) => !v)}
                          className="flex w-full items-center justify-between px-3 pb-1"
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                            All available models ({liveProviders.reduce((n, p) => n + p.models.length, 0)})
                          </span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 text-ink-faint transition ${liveOpen ? "rotate-180" : ""}`}
                          />
                        </button>
                        {liveOpen && (
                          <div>
                            <div className="px-2 pb-1.5">
                              <input
                                value={liveFilter}
                                onChange={(e) => setLiveFilter(e.target.value)}
                                placeholder="Filter models…"
                                className="field w-full py-1.5 text-xs"
                                spellCheck={false}
                              />
                            </div>
                            {liveProviders.map((p) => {
                              const q = liveFilter.trim().toLowerCase();
                              const list = q
                                ? p.models.filter((m) => m.toLowerCase().includes(q))
                                : p.models;
                              if (list.length === 0) return null;
                              const free = ["groq", "google", "mistral", "nvidia"].includes(p.provider);
                              return (
                                <div key={p.provider} className="mb-1">
                                  <p className="px-3 pb-0.5 pt-1.5 text-[11px] font-medium text-ink-faint">
                                    {p.label} · {list.length}
                                  </p>
                                  {list.slice(0, 60).map((m) => {
                                    const id = makeLiveId(p.provider as never, m);
                                    return (
                                      <button
                                        key={id}
                                        onClick={() => setActiveModel(id)}
                                        className="flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left hover:bg-paper-sunk"
                                      >
                                        <span className="min-w-0 flex-1 truncate text-sm text-ink">{m}</span>
                                        {free ? (
                                          <span className="chip border-sage-200 bg-sage-50 text-sage-700">Free</span>
                                        ) : (
                                          <span className="chip border-line bg-paper-sunk text-ink-faint">Paid</span>
                                        )}
                                        {id === curModelId && <Check className="h-4 w-4 shrink-0 text-sage-500" />}
                                      </button>
                                    );
                                  })}
                                  {list.length > 60 && (
                                    <p className="px-3 py-0.5 text-[11px] text-ink-faint">
                                      +{list.length - 60} more — type to filter
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Premium — waitlist */}
                    <div className="mt-2 border-t border-line pt-2">
                      <div className="flex items-center justify-between px-3 pb-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Premium — GPT, Claude, Grok
                        </p>
                        <button
                          onClick={() => { setModelMenu(false); setWaitlistModel("any"); }}
                          className="text-[11px] font-semibold text-clay-600 hover:text-clay-700"
                        >
                          Join waitlist →
                        </button>
                      </div>
                      {PAID_MODELS.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => { setModelMenu(false); setWaitlistModel(m.name); }}
                          className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-paper-sunk"
                        >
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-medium text-ink-soft">{m.name}</span>
                              <span className="chip border-line bg-paper-sunk text-ink-faint">Waitlist</span>
                            </span>
                            <span className="mt-0.5 block text-xs text-ink-faint">Paid — tap to request it</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Any other model: paste an OpenRouter model id (full 300+ roster) */}
                  <div className="border-t border-line p-2.5">
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      Any other model
                    </label>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const id = customModel.trim();
                        if (id) setActiveModel(CUSTOM_PREFIX + id);
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        placeholder="e.g. anthropic/claude-3.7-sonnet"
                        className="field flex-1 py-1.5 text-xs"
                        spellCheck={false}
                      />
                      <button type="submit" className="btn-primary px-3 py-1.5 text-xs" disabled={!customModel.trim()}>
                        Use
                      </button>
                    </form>
                    <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">
                      Paste any id from openrouter.ai/models. &quot;Free&quot; models run on a free Groq key;
                      GPT, Claude and Gemini need a paid key.
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Conversation / empty state */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
            {curMode === "research" && status && !status.searchConnected && (
              <div className={`mb-5 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${ACCENT.research.soft}`}>
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Live web search isn&apos;t connected yet, so Research answers use the model&apos;s own
                  knowledge and won&apos;t include sources. Real retrieved citations arrive in a later phase.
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
            {/* Top-3 model suggestions (only on Orbit Smart, after a typing pause).
                Reads deferredInput so it never flickers mid-word while typing. */}
            {curModelId === "auto" && deferredInput.trim().length >= 8 && !loading && (
              <div className="mb-2 animate-fade-up">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] text-ink-faint">
                  <Zap className="h-3.5 w-3.5 text-clay-500" />
                  Best models for this — tap one, send to let Orbit choose, or pick any model yourself:
                </p>
                <div className="flex flex-wrap gap-2">
                  {rankModels(deferredInput, curMode).map((s) => (
                    <button
                      key={s.model.id}
                      onClick={() => send(input, { modelId: s.model.id })}
                      className={`group flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs transition hover:shadow-soft ${
                        s.top ? "border-clay-200 bg-clay-50" : "border-line bg-paper-raised"
                      }`}
                      title={`Send using ${s.model.name}`}
                    >
                      <Sparkles className={`h-3.5 w-3.5 shrink-0 ${s.top ? "text-clay-600" : "text-ink-faint"}`} />
                      <span>
                        <span className="font-medium text-ink">{s.model.name}</span>
                        <span className="ml-1 text-ink-faint">· {s.reason}</span>
                      </span>
                    </button>
                  ))}
                  {/* Manual escape hatch — open the full model picker right here */}
                  <button
                    onClick={() => setModelMenu(true)}
                    className="flex items-center gap-1.5 rounded-xl border border-dashed border-line bg-paper px-3 py-1.5 text-xs text-ink-faint transition hover:text-ink hover:shadow-soft"
                    title="Choose from all available models"
                  >
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    <span>More models…</span>
                  </button>
                </div>
              </div>
            )}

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
              Orbit can make mistakes. Check important information. Your prompts are sent to the selected
              model provider.
            </p>
          </div>
        </div>
      </main>

      {waitlistModel !== null && (
        <WaitlistModal model={waitlistModel} onClose={() => setWaitlistModel(null)} />
      )}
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
              <span className="text-xs font-semibold uppercase tracking-wide">Premium model</span>
            </div>
            <h3 className="font-serif text-xl text-ink">
              Want {model === "any" ? "GPT, Claude & more" : model}?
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
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{msg.content}</div>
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
