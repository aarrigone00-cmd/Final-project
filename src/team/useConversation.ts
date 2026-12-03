/**
 * Polls GET /api/team/conversations/:id/events per 003:
 * every 2s while working / needs_approval, every 10s otherwise, paused while the tab is hidden,
 * `after` = the `cursor` the server returned (else the last event id seen), events de-duplicated
 * (and updated in place) by id and kept in time order (subagent steps can arrive slightly late).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { isAbort, teamApi, TeamApiError } from "./api";
import type { SessionStatus, UiEvent } from "./types";

/** If the server hasn't started working this long after a send, trust its status again. */
const OPTIMISTIC_MAX_MS = 60_000;

const FAST = 2000;
const SLOW = 10000;

export interface ConversationState {
  events: UiEvent[];
  status: SessionStatus | null;
  costUsd: number | null;
  loading: boolean;
  error: string | null;
  /** Ids of events that arrived after the first load (used to announce new agent messages). */
  freshIds: Set<string>;
}

/** Time order; Array.prototype.sort is stable, so equal times keep arrival order. */
function byTime(a: UiEvent, b: UiEvent): number {
  const ta = Date.parse(a.at);
  const tb = Date.parse(b.at);
  return Number.isFinite(ta) && Number.isFinite(tb) ? ta - tb : 0;
}

const EMPTY: ConversationState = { events: [], status: null, costUsd: null, loading: false, error: null, freshIds: new Set() };

export function useConversation(id: string | null, onAuthLost: () => void) {
  const [state, setState] = useState<ConversationState>(EMPTY);
  const lastId = useRef<string | null>(null);
  const statusRef = useRef<SessionStatus | null>(null);
  const timer = useRef<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const inFlight = useRef(false);
  const authLost = useRef(onAuthLost);
  authLost.current = onAuthLost;
  /** Status forced locally (e.g. right after sending) until the server confirms something newer. */
  const optimistic = useRef<SessionStatus | null>(null);
  /** When the optimistic status was set; it gives up after OPTIMISTIC_MAX_MS if the server never confirms. */
  const optimisticSince = useRef(0);
  const pendingNudge = useRef<{ id: string; status: SessionStatus | null } | null>(null);

  /**
   * The current conversation id, read through a ref so callers holding an older render's copy
   * (e.g. send() right after creating the conversation) still act on the live id.
   */
  const idRef = useRef<string | null>(id);
  /** Set by poll/schedule below; lets schedule call the latest poll without a stale closure. */
  const pollRef = useRef<() => Promise<void>>(async () => {});

  const schedule = useCallback((ms?: number) => {
    // Never cancel a pending check unless we can book the next one: a missing id must not
    // leave polling stopped (the id effect starts polling as soon as the id exists).
    if (!idRef.current || document.hidden) return;
    if (timer.current) window.clearTimeout(timer.current);
    const s = optimistic.current ?? statusRef.current;
    const delay = ms ?? (s === "working" || s === "needs_approval" ? FAST : SLOW);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void pollRef.current();
    }, delay);
  }, []);

  const poll = useCallback(async () => {
    if (!id || id !== idRef.current) return;
    if (inFlight.current) {
      // A check is already running; it books the next one when it finishes.
      return;
    }
    inFlight.current = true;
    const c = new AbortController();
    ctrl.current = c;
    const first = lastId.current === null;
    try {
      const res = await teamApi.events(id, lastId.current, c.signal);
      if (c.signal.aborted || id !== idRef.current) return;
      const incoming = res.events ?? [];
      if (typeof res.cursor === "string" && res.cursor) lastId.current = res.cursor;
      else if (incoming.length) lastId.current = incoming[incoming.length - 1].id;
      else if (first) lastId.current = lastId.current ?? "";
      // An optimistic "working" holds until the server reports it is working, reaches a final state,
      // or something new arrives from an agent. The echo of the user's own message doesn't count:
      // it shows up before the session leaves "idle", and treating it as news slowed polling to 10s.
      const fromAgents = incoming.some((e) => e.kind !== "user");
      const settled = res.status === "budget_reached" || res.status === "ended" || res.status === "error";
      const expired = Date.now() - optimisticSince.current > OPTIMISTIC_MAX_MS;
      if (
        optimistic.current &&
        (res.status === "working" || res.status === "needs_approval" || settled || fromAgents || expired)
      ) {
        optimistic.current = null;
      }
      statusRef.current = res.status;
      setState((prev) => {
        const map = new Map(prev.events.map((e, i) => [e.id, i]));
        const events = prev.events.slice();
        const fresh = new Set<string>();
        for (const ev of incoming) {
          const at = map.get(ev.id);
          if (at !== undefined) events[at] = ev;
          else {
            map.set(ev.id, events.length);
            events.push(ev);
            if (!first) fresh.add(ev.id);
          }
        }
        events.sort(byTime);
        return {
          events,
          status: res.status,
          costUsd: typeof res.costUsd === "number" ? res.costUsd : prev.costUsd,
          loading: false,
          error: null,
          freshIds: fresh,
        };
      });
    } catch (e) {
      if (isAbort(e)) return;
      if (e instanceof TeamApiError && e.status === 401) {
        authLost.current();
        return;
      }
      setState((p) => ({ ...p, loading: false, error: e instanceof Error ? e.message : "Couldn't load the conversation." }));
    } finally {
      inFlight.current = false;
      if (ctrl.current === c && !c.signal.aborted) schedule();
    }
  }, [id, schedule]);
  pollRef.current = poll;

  // Reset + first load whenever the conversation changes.
  useEffect(() => {
    idRef.current = id;
    pollRef.current = poll;
    lastId.current = null;
    statusRef.current = null;
    const early = pendingNudge.current?.id === id ? pendingNudge.current : null;
    pendingNudge.current = null;
    optimistic.current = early?.status ?? null;
    optimisticSince.current = Date.now();
    setState({ ...EMPTY, loading: !!id, status: early?.status ?? null });
    if (!id) return;
    void poll();
    const onVis = () => {
      if (document.hidden) {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
      } else {
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = null;
      ctrl.current?.abort();
      ctrl.current = null;
      inFlight.current = false;
    };
  }, [id, poll]);

  /** After the user acts (send / allow / stop): show "working" now and poll soon. */
  const nudge = useCallback(
    (status: SessionStatus | null = "working", forId?: string) => {
      if (forId && forId !== idRef.current) {
        // The conversation was just created and the hook hasn't switched to it yet:
        // remember the nudge; the id effect applies it and polls straight away.
        pendingNudge.current = { id: forId, status };
        return;
      }
      optimistic.current = status;
      optimisticSince.current = Date.now();
      if (status) setState((p) => ({ ...p, status }));
      schedule(600);
    },
    [schedule],
  );

  /** Locally mark an approval resolved (the `after` cursor won't re-send it). */
  const resolveApproval = useCallback((toolUseId: string) => {
    setState((p) => ({
      ...p,
      events: p.events.map((e) => (e.kind === "approval" && e.toolUseId === toolUseId ? { ...e, resolved: true } : e)),
    }));
  }, []);

  const retry = useCallback(() => {
    setState((p) => ({ ...p, error: null }));
    void poll();
  }, [poll]);

  return { ...state, status: optimistic.current ?? state.status, nudge, resolveApproval, retry };
}
