"use client";

/* The chat list and everything about keeping it: who is signed in, saving to this
   device, and syncing across devices. app/chat/page.tsx only edits chats.

   Rules this file exists to hold:
   - Only a CONFIRMED sign-out erases this device's chats. A failed check never does.
   - A change is saved on the device first and stays marked "dirty" until the server
     accepts it, so a failed upload is retried rather than forgotten.
   - `memory` says what is actually true right now; the sidebar shows it verbatim. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Conversation } from "./types";
import { checkSession } from "./session";
import {
  CONVERSATIONS_KEY,
  DELETED_KEY,
  OWNER_KEY,
  addPendingDelete,
  clearConversations,
  confirmDelete,
  loadConversations,
  loadPendingDeletes,
  openStore,
  writeConversations,
} from "./store";
import {
  deleteRemote,
  fetchRemote,
  fromRemote,
  isDirty,
  markDirty,
  markSaved,
  mergeOne,
  pushRemote,
  type Failure,
} from "./sync";

export type Status = { modelConnected: boolean; searchConnected: boolean; authConfigured?: boolean };

export type Memory =
  | "checking" // still finding out
  | "unknown" // couldn't find out whether the user is signed in
  | "out" // signed out: nothing is kept
  | "full" // signed in, but this browser can't store the chats
  | "device" // signed in, no database: only on this device
  | "synced" // every chat is in the database
  | "syncing" // changes are on their way
  | "sync-error" // saved here; the database couldn't be reached
  | "partial"; // synced, except chats the server can't store

const PUSH_DELAY = 1500;
const STREAM_SAVE_EVERY = 400;
const RETRY_MIN = 30_000;
const RETRY_MAX = 300_000;
const RECHECK_AFTER = 15_000;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useChats() {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [session, setSession] = useState<"checking" | "unknown" | "out" | "in">("checking");
  const [cloud, setCloud] = useState<"checking" | "on" | "partial" | Failure>("checking");
  const [stored, setStored] = useState(true);

  // Always the latest list, so async work never acts on a stale render.
  const list = useRef<Conversation[]>([]);
  const owner = useRef<string | null>(null); // confirmed user, or null when nothing may be saved
  const lastOwner = useRef<string | null>(null); // whose chats are on screen
  const streaming = useRef<string | null>(null); // chat being answered; uploaded once it's done
  const lastStreamSave = useRef(0);
  const connecting = useRef(false);
  const lastConnect = useRef(0);
  const syncing = useRef(false);
  const queued = useRef<{ pull: boolean } | null>(null);
  const cloudOff = useRef(false);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retryDelay = useRef(RETRY_MIN);
  const connectRef = useRef<() => void>(() => {});

  const show = useCallback((next: Conversation[]) => {
    list.current = next;
    setConvs(next);
  }, []);

  const store = useCallback((changed: Conversation[], removed: string[] = []) => {
    if (owner.current) setStored(writeConversations(owner.current, changed, removed));
  }, []);

  /** Apply what the server told us, on screen and on the device. */
  const absorb = useCallback(
    (changed: Conversation[], removed: string[]) => {
      if (!changed.length && !removed.length) return;
      const byId = new Map(list.current.map((c) => [c.id, c]));
      for (const c of changed) byId.set(c.id, c);
      for (const id of removed) byId.delete(id);
      show([...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt));
      store(changed, removed);
    },
    [show, store],
  );

  const scheduleRetry = useCallback(() => {
    clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => connectRef.current(), retryDelay.current);
    retryDelay.current = Math.min(retryDelay.current * 2, RETRY_MAX);
  }, []);

  const syncOnce = useCallback(
    async (me: string, pull: boolean): Promise<"on" | "partial" | Failure> => {
      const stillMe = () => owner.current === me;

      for (const id of loadPendingDeletes()) {
        const failure = await deleteRemote(me, id);
        if (failure) return failure;
        confirmDelete(me, id);
      }

      if (pull) {
        const remote = await fetchRemote(me);
        if (typeof remote === "string") return remote;
        if (!stillMe()) return "error";
        const gone = new Set([...remote.deleted, ...loadPendingDeletes()]);
        const local = new Map(list.current.map((c) => [c.id, c]));
        const changed: Conversation[] = [];
        for (const r of remote.conversations) {
          const mine = local.get(r.id);
          if (gone.has(r.id) || r.id === streaming.current) continue;
          const next = mine ? mergeOne(mine, r) : fromRemote(r);
          if (next !== mine) changed.push(next);
        }
        if (remote.complete) {
          // Not listed and not deleted: the database lost it (e.g. it was replaced).
          const listed = new Set(remote.conversations.map((r) => r.id));
          for (const c of list.current) {
            if (!listed.has(c.id) && !gone.has(c.id) && !isDirty(c)) changed.push(markDirty(c));
          }
        }
        absorb(changed, list.current.filter((c) => gone.has(c.id)).map((c) => c.id));
      }

      const sent = new Map(
        list.current.filter((c) => isDirty(c) && c.id !== streaming.current).map((c) => [c.id, c]),
      );
      const rejected = new Set<string>();
      const failure = await pushRemote(me, [...sent.values()], (results) => {
        if (!stillMe()) return;
        const changed: Conversation[] = [];
        const removed: string[] = [];
        for (const r of results) {
          const mine = list.current.find((c) => c.id === r.id);
          if (r.status === "rejected") rejected.add(r.id);
          if (!mine) continue; // deleted here meanwhile; the pending delete covers it
          if (r.status === "saved") changed.push(markSaved(mine, sent.get(r.id)!, r.rev));
          else if (r.status === "conflict") changed.push(mergeOne(mine, r.remote));
          else if (r.status === "deleted") removed.push(r.id);
        }
        absorb(changed, removed);
      });
      if (failure) return failure;
      if (!stillMe()) return "error";
      // Merged after a conflict, or edited during the upload: send again.
      if (list.current.some((c) => sent.has(c.id) && isDirty(c) && !rejected.has(c.id))) {
        queued.current ??= { pull: false };
      }
      return rejected.size ? "partial" : "on";
    },
    [absorb],
  );

  const sync = useCallback(
    async (pull: boolean) => {
      if (!owner.current) return;
      if (syncing.current) {
        queued.current = { pull: pull || !!queued.current?.pull };
        return;
      }
      syncing.current = true;
      clearTimeout(pushTimer.current);
      try {
        let next: { pull: boolean } | null = { pull };
        while (next && owner.current) {
          queued.current = null;
          const outcome = await syncOnce(owner.current, next.pull);
          setCloud(outcome);
          cloudOff.current = outcome === "off";
          if (outcome === "error") scheduleRetry();
          else retryDelay.current = RETRY_MIN;
          next = outcome === "on" || outcome === "partial" ? queued.current : null;
        }
      } finally {
        syncing.current = false;
      }
    },
    [syncOnce, scheduleRetry],
  );

  const schedulePush = useCallback(() => {
    if (!owner.current || cloudOff.current) return;
    clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => sync(false), PUSH_DELAY);
  }, [sync]);

  /** Find out who is signed in, then load and sync their chats. Safe to repeat. */
  const connect = useCallback(async () => {
    if (connecting.current) return;
    connecting.current = true;
    lastConnect.current = Date.now();
    clearTimeout(retryTimer.current);
    try {
      let who: Awaited<ReturnType<typeof checkSession>> | { state: "disabled" } = { state: "unknown" };
      for (const delay of [0, 1000, 3000]) {
        if (delay) await wait(delay);
        const st: Status | null = await fetch("/api/status", { signal: AbortSignal.timeout(10_000) })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (st) setStatus(st);
        if (st?.authConfigured === false) who = { state: "disabled" };
        else if (st?.authConfigured) who = await checkSession();
        if (who.state !== "unknown") break;
      }

      if (who.state === "unknown") {
        setStatus((prev) => prev ?? { modelConnected: false, searchConnected: false });
        // Keep everything as it is. If we already knew the user, carry on as them.
        if (!owner.current) setSession("unknown");
        scheduleRetry();
        return;
      }

      if (who.state !== "in") {
        owner.current = null;
        // Signed out → keep nothing on this device. (With sign-in switched off on the
        // server nobody signed out, so stored chats are left alone, just not shown.)
        if (who.state === "out") clearConversations();
        setSession("out");
        return;
      }

      const me = who.userId;
      if (lastOwner.current && lastOwner.current !== me) show([]); // someone else's chats
      openStore(me);
      owner.current = me;
      lastOwner.current = me;
      // This device's chats, plus any started here while we were still finding out.
      const deleted = new Set(loadPendingDeletes());
      const saved = loadConversations().filter((c) => !deleted.has(c.id));
      const savedIds = new Set(saved.map((c) => c.id));
      const extra = list.current.filter((c) => !savedIds.has(c.id) && !deleted.has(c.id));
      const live = list.current.find((c) => c.id === streaming.current);
      show(
        [...saved.map((c) => (live && c.id === live.id ? live : c)), ...extra].sort(
          (a, b) => b.updatedAt - a.updatedAt,
        ),
      );
      store(extra.filter(isDirty));
      setSession("in");
      await sync(true);
    } finally {
      connecting.current = false;
    }
  }, [scheduleRetry, show, store, sync]);

  useEffect(() => {
    connectRef.current = connect;
    connect();

    const recheck = () => {
      if (Date.now() - lastConnect.current > RECHECK_AFTER) connect();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") recheck();
      else if (!cloudOff.current && list.current.some(isDirty)) sync(false); // leaving: don't wait
    };
    const onOnline = () => connect();
    // Another tab changed this device's chats: take its version so we don't undo it.
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === OWNER_KEY) {
        connect();
      } else if (owner.current && e.key === CONVERSATIONS_KEY && e.newValue) {
        const byId = new Map(list.current.map((c) => [c.id, c]));
        for (const c of loadConversations()) if (c.id !== streaming.current) byId.set(c.id, c);
        show([...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt));
      } else if (owner.current && e.key === DELETED_KEY) {
        const deleted = new Set(loadPendingDeletes());
        if (list.current.some((c) => deleted.has(c.id))) show(list.current.filter((c) => !deleted.has(c.id)));
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("storage", onStorage);
      clearTimeout(pushTimer.current);
      clearTimeout(retryTimer.current);
    };
  }, [connect, show, sync]);

  /** The current version of a chat (never a stale render's copy). */
  const get = useCallback((id: string) => list.current.find((c) => c.id === id), []);

  /** Add a chat, or replace it with an edited version. */
  const put = useCallback(
    (conv: Conversation) => {
      const next = markDirty(conv);
      show(
        list.current.some((c) => c.id === conv.id)
          ? list.current.map((c) => (c.id === conv.id ? next : c))
          : [next, ...list.current],
      );
      store([next]);
      schedulePush();
    },
    [show, store, schedulePush],
  );

  /** Edit a chat while its reply streams in. Call `finishStream` afterwards. */
  const stream = useCallback(
    (id: string, edit: (c: Conversation) => Conversation) => {
      const cur = list.current.find((c) => c.id === id);
      if (!cur) return; // deleted mid-reply: stay deleted
      streaming.current = id;
      const next = markDirty(edit(cur));
      show(list.current.map((c) => (c.id === id ? next : c)));
      if (Date.now() - lastStreamSave.current > STREAM_SAVE_EVERY) {
        lastStreamSave.current = Date.now();
        store([next]);
      }
    },
    [show, store],
  );

  const finishStream = useCallback(
    (id: string) => {
      streaming.current = null;
      const cur = list.current.find((c) => c.id === id);
      if (cur) store([cur]);
      schedulePush();
    },
    [store, schedulePush],
  );

  const remove = useCallback(
    (id: string) => {
      show(list.current.filter((c) => c.id !== id));
      if (!owner.current) return;
      addPendingDelete(owner.current, id);
      store([], [id]);
      if (!cloudOff.current) sync(false);
    },
    [show, store, sync],
  );

  let memory: Memory;
  if (session !== "in") memory = session;
  else if (cloud === "on") memory = convs.some(isDirty) ? "syncing" : "synced";
  else if (!stored) memory = "full";
  else if (cloud === "off") memory = "device";
  else if (cloud === "error") memory = "sync-error";
  else memory = cloud;

  return { convs, status, memory, recheck: connect, get, put, stream, finishStream, remove };
}
