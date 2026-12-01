import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Background } from "../components/Background";
import { LensIcon, Spinner, XIcon } from "../components/Icons";
import { APP_NAME } from "../lib/copy";
import { LEAD_KEY } from "./agents";
import { isAbort, teamApi, TeamApiError } from "./api";
import { AgentRail } from "./components/AgentRail";
import { Chat, type ChatHandle } from "./components/Chat";
import { Login } from "./components/Login";
import { missingEnv, Setup } from "./components/Setup";
import { MenuIcon } from "./components/TeamIcons";
import type { Conversation, TeamStatus } from "./types";
import { useConversation } from "./useConversation";

type Phase = "checking" | "login" | "setup" | "ready" | "offline";

export default function TeamPage() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [status, setStatus] = useState<TeamStatus | null>(null);
  const [serverMessage, setServerMessage] = useState<string | null>(null);

  const loadStatus = useCallback(async (signal?: AbortSignal) => {
    setPhase("checking");
    try {
      const s = await teamApi.status(signal);
      setStatus(s);
      setServerMessage(null);
      setPhase(missingEnv(s.configured).length === 0 && s.ready ? "ready" : "setup");
    } catch (e) {
      if (isAbort(e)) return;
      if (e instanceof TeamApiError && e.status === 401) return setPhase("login");
      if (e instanceof TeamApiError && e.status === 503) {
        const body = e.body as Partial<TeamStatus> | null;
        if (body?.configured) setStatus({ configured: body.configured, ready: false, agents: body.agents ?? [] });
        setServerMessage(e.message);
        return setPhase("setup");
      }
      setServerMessage(e instanceof Error ? e.message : "Couldn't reach the team.");
      setPhase("offline");
    }
  }, []);

  useEffect(() => {
    document.title = `Team · ${APP_NAME}`;
    const c = new AbortController();
    void loadStatus(c.signal);
    return () => c.abort();
  }, [loadStatus]);

  const onAuthLost = useCallback(() => setPhase("login"), []);

  async function signOut() {
    try {
      await teamApi.logout();
    } finally {
      setPhase("login");
    }
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <Background />
      <a href="#team-main" className="sr-only-focusable absolute left-3 top-3 z-50 rounded-sm bg-surface-raised px-3 py-2 text-ink">
        Skip to chat
      </a>
      {phase === "ready" && status ? (
        <Workspace agents={status.agents} onAuthLost={onAuthLost} onSignOut={signOut} />
      ) : (
        <>
          <TopBar />
          {phase === "checking" && (
            <main className="grid flex-1 place-items-center" aria-busy="true">
              <p className="flex items-center gap-2 text-body text-ink-2" role="status">
                <Spinner className="size-4" /> Checking your sign-in…
              </p>
            </main>
          )}
          {phase === "login" && <Login onDone={() => void loadStatus()} />}
          {phase === "setup" && (
            <Setup status={status} serverMessage={serverMessage} onReady={() => void loadStatus()} onAuthLost={onAuthLost} />
          )}
          {phase === "offline" && (
            <main className="grid flex-1 place-items-center px-4">
              <div className="glass max-w-sm p-6 text-center" role="alert">
                <p className="text-body text-ink">{serverMessage}</p>
                <button
                  type="button"
                  onClick={() => void loadStatus()}
                  className="press mt-4 h-11 rounded-sm bg-accent px-5 font-medium text-on-accent hover:bg-accent-hover"
                >
                  Try again
                </button>
              </div>
            </main>
          )}
        </>
      )}
    </div>
  );
}

function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-divider bg-surface-strong px-3 sm:px-5">
      {children}
      <a href="/" className="flex min-h-11 items-center gap-2 rounded-sm px-1 font-semibold text-ink">
        <LensIcon className="size-5 text-accent-text" />
        <span className="max-[340px]:sr-only">{APP_NAME}</span>
      </a>
      <span aria-hidden="true" className="text-ink-2">/</span>
      <a href="/team" aria-current="page" className="flex min-h-11 items-center rounded-sm px-1 font-medium text-accent-text">
        Team
      </a>
    </header>
  );
}

function Workspace({
  agents,
  onAuthLost,
  onSignOut,
}: {
  agents: TeamStatus["agents"];
  onAuthLost: () => void;
  onSignOut: () => void;
}) {
  const [agentKey, setAgentKey] = useState<string>(LEAD_KEY);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convError, setConvError] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const chatRef = useRef<ChatHandle>(null);
  const drawerBtn = useRef<HTMLButtonElement>(null);
  const drawerPanel = useRef<HTMLDivElement>(null);

  const convo = useConversation(conversationId, onAuthLost);
  const agent = agents.find((a) => a.key === agentKey) ?? agents[0];

  const loadConversations = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await teamApi.conversations(signal);
        setConversations(res.conversations ?? []);
        setConvError(null);
      } catch (e) {
        if (isAbort(e)) return;
        if (e instanceof TeamApiError && e.status === 401) return onAuthLost();
        setConvError("Couldn't load recent conversations.");
      }
    },
    [onAuthLost],
  );

  useEffect(() => {
    const c = new AbortController();
    void loadConversations(c.signal);
    chatRef.current?.focusComposer();
    return () => c.abort();
  }, [loadConversations]);

  // Drop optimistic user bubbles once the server echoes them back.
  useEffect(() => {
    if (!pending.length) return;
    const echoed = new Set(convo.events.filter((e) => e.kind === "user").map((e) => (e as { text: string }).text.trim()));
    setPending((p) => {
      const next = p.filter((t) => !echoed.has(t.trim()));
      return next.length === p.length ? p : next;
    });
  }, [convo.events, pending.length]);

  // Drawer: Escape closes, focus moves in and returns to the toggle.
  useEffect(() => {
    if (!drawer) return;
    const panel = drawerPanel.current;
    panel?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
      if (e.key === "Tab" && panel) {
        const f = panel.querySelectorAll<HTMLElement>("button, a[href]");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      drawerBtn.current?.focus();
    };
  }, [drawer]);

  function pickAgent(key: string) {
    setAgentKey(key);
    setConversationId(null);
    setPending([]);
    setSendError(null);
    setDrawer(false);
    window.setTimeout(() => chatRef.current?.focusComposer(), 0);
  }

  function openConversation(c: Conversation) {
    setAgentKey(c.agentKey);
    setConversationId(c.id);
    setPending([]);
    setSendError(null);
    setDrawer(false);
    window.setTimeout(() => chatRef.current?.focusComposer(), 0);
  }

  async function send(text: string): Promise<boolean> {
    setSending(true);
    setSendError(null);
    setPending((p) => [...p, text]);
    try {
      let id = conversationId;
      if (!id) {
        id = (await teamApi.createConversation(agentKey)).id;
        setConversationId(id);
        const now = new Date().toISOString();
        setConversations((cs) => [{ id: id!, agentKey, title: text.slice(0, 60), createdAt: now }, ...cs]);
      }
      await teamApi.send(id, text);
      // Pass the id: `convo` here may be the render from before the conversation existed.
      convo.nudge("working", id);
      void loadConversations();
      return true;
    } catch (e) {
      setPending((p) => p.filter((t) => t !== text));
      if (e instanceof TeamApiError && e.status === 401) onAuthLost();
      else setSendError(e instanceof Error ? e.message : "Your message didn't send. Try again.");
      return false;
    } finally {
      setSending(false);
    }
  }

  async function decide(toolUseId: string, allow: boolean) {
    if (!conversationId) return;
    await teamApi.confirm(conversationId, toolUseId, allow);
    convo.resolveApproval(toolUseId);
    convo.nudge("working", conversationId);
  }

  async function stop() {
    if (!conversationId) return;
    try {
      await teamApi.stop(conversationId);
      convo.nudge(null, conversationId);
      // The Stop button is about to disappear; keep keyboard focus in the chat, not the page top.
      chatRef.current?.focusComposer();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Couldn't stop. Try again.");
    }
  }

  const rail = (
    <AgentRail
      agents={agents}
      conversations={conversations}
      conversationsError={convError}
      activeAgentKey={agentKey}
      activeConversationId={conversationId}
      onPickAgent={pickAgent}
      onOpenConversation={openConversation}
    />
  );

  const title = conversationId
    ? (conversations.find((c) => c.id === conversationId)?.title ?? "Conversation")
    : `New conversation with ${agent?.persona ?? "Atlas"}`;

  return (
    <div className="flex h-dvh flex-col">
      <TopBar>
        <button
          ref={drawerBtn}
          type="button"
          onClick={() => setDrawer(true)}
          aria-expanded={drawer}
          aria-controls="team-drawer"
          className="press -ml-1 grid size-11 place-items-center rounded-sm text-ink hover:bg-row-hover lg:hidden"
        >
          <MenuIcon className="size-5" />
          <span className="sr-only">Team and conversations</span>
        </button>
      </TopBar>
      <div className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 gap-4 p-0 lg:p-4">
        <aside className="glass hidden w-[300px] shrink-0 flex-col overflow-y-auto p-3 lg:flex" aria-label="Team">
          {rail}
          <SignOut onSignOut={onSignOut} />
        </aside>

        <main id="team-main" className="glass-strong flex min-h-0 min-w-0 flex-1 flex-col max-lg:rounded-none max-lg:border-x-0">
          <div className="flex items-center gap-3 border-b border-divider px-4 py-3 sm:px-6">
            <h1 className="min-w-0 flex-1 truncate text-callout font-semibold text-ink">{title}</h1>
            {conversationId && (
              <button
                type="button"
                onClick={() => pickAgent(agentKey)}
                className="press min-h-11 shrink-0 rounded-sm px-2 text-caption sm:min-h-9 font-medium text-accent-text hover:bg-row-hover"
              >
                New conversation
              </button>
            )}
          </div>
          <Chat
            ref={chatRef}
            agent={agent}
            agents={agents}
            events={convo.events}
            freshIds={convo.freshIds}
            pending={pending}
            status={conversationId ? convo.status : null}
            costUsd={convo.costUsd}
            loading={convo.loading}
            error={convo.error}
            sendError={sendError}
            sending={sending}
            onSend={send}
            onDecide={decide}
            onStop={stop}
            onRetry={convo.retry}
          />
        </main>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Team and conversations" id="team-drawer">
          <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_30%,transparent)] animate-fade-in" onClick={() => setDrawer(false)} />
          <div
            ref={drawerPanel}
            className="glass-raised animate-toast-in absolute inset-y-0 left-0 flex w-[min(320px,88vw)] flex-col overflow-y-auto rounded-l-none p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="px-2 font-semibold text-ink">Team</p>
              <button
                type="button"
                onClick={() => setDrawer(false)}
                className="press grid size-11 place-items-center rounded-sm text-ink hover:bg-row-hover"
              >
                <XIcon className="size-5" />
                <span className="sr-only">Close</span>
              </button>
            </div>
            {rail}
            <SignOut onSignOut={onSignOut} />
          </div>
        </div>
      )}
    </div>
  );
}

function SignOut({ onSignOut }: { onSignOut: () => void }) {
  return (
    <button
      type="button"
      onClick={onSignOut}
      className="press mt-auto min-h-11 self-start rounded-sm px-2 pt-4 text-caption font-medium text-ink-2 hover:text-ink"
    >
      Sign out
    </button>
  );
}
