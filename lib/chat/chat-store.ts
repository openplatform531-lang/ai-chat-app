import {
  freshChats,
  loadChatsFromDb,
  migrateLocalChatsIfNeeded,
  saveChatsToDb,
} from "@/lib/chat/session-db";
import { createEmptySession, pruneChats } from "@/lib/chat/session-storage";
import type { ChatSession, StoredChats } from "@/lib/chat/types";

const STORAGE_WARNING =
  "대화를 클라우드에 저장하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도하세요.";

export type ChatStoreSnapshot = {
  ready: boolean;
  active: ChatSession;
  sessions: ChatSession[];
  storageWarning: string | null;
};

const PENDING_SESSION: ChatSession = {
  id: "pending",
  title: "",
  updatedAt: "",
  messages: [],
};

const SERVER_SNAPSHOT: ChatStoreSnapshot = {
  ready: false,
  active: PENDING_SESSION,
  sessions: [],
  storageWarning: null,
};

const listeners = new Set<() => void>();
let state: StoredChats | null = null;
let snapshot: ChatStoreSnapshot | null = null;
let hydrateStarted = false;
let persistSeq = 0;

export function subscribeChats(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getChatsServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function getChatsSnapshot(): ChatStoreSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  ensureHydrate();
  return snapshot ?? SERVER_SNAPSHOT;
}

export function getSession(id: string): ChatSession | undefined {
  getChatsSnapshot();
  return state?.sessions.find((session) => session.id === id);
}

export function updateSession(
  id: string,
  recipe: (session: ChatSession) => ChatSession,
) {
  const current = readState();
  const target = current.sessions.find((session) => session.id === id);
  if (!target) return;
  const next = recipe(target);
  if (next === target) return;
  commit({
    ...current,
    sessions: current.sessions.map((session) =>
      session.id === id ? next : session,
    ),
  });
}

export function selectSession(id: string) {
  const current = readState();
  if (current.activeId === id) return;
  if (!current.sessions.some((session) => session.id === id)) return;
  commit({ ...current, activeId: id });
}

export function startNewSession() {
  const current = readState();
  const active = current.sessions.find(
    (session) => session.id === current.activeId,
  );
  if (active && active.messages.length === 0) return;
  const session = createEmptySession();
  commit({
    ...current,
    activeId: session.id,
    sessions: [session, ...current.sessions],
  });
}

export function deleteSession(id: string) {
  const current = readState();
  const sessions = current.sessions.filter((session) => session.id !== id);
  if (current.activeId !== id) {
    commit({ ...current, sessions });
    return;
  }
  const nextActive = sessions.find((session) => session.messages.length > 0);
  if (nextActive) {
    commit({ ...current, activeId: nextActive.id, sessions });
    return;
  }
  const session = createEmptySession();
  commit({ version: 2, activeId: session.id, sessions: [session] });
}

function ensureHydrate() {
  if (hydrateStarted) return;
  hydrateStarted = true;
  void hydrate();
}

async function hydrate() {
  try {
    await migrateLocalChatsIfNeeded();
    const loaded = await loadChatsFromDb();
    const initial = loaded && loaded.sessions.length > 0 ? loaded : freshChats();
    state = pruneChats(ensureActive(initial));
    snapshot = buildSnapshot(state, null);
    if (!loaded || loaded.sessions.length === 0) {
      void persist(state);
    }
  } catch (error) {
    state = pruneChats(ensureActive(freshChats()));
    const detail =
      error instanceof Error && error.message
        ? error.message
        : STORAGE_WARNING;
    snapshot = buildSnapshot(state, detail);
  }
  listeners.forEach((listener) => listener());
}

function readState(): StoredChats {
  getChatsSnapshot();
  if (!state) throw new Error("chat store is not ready");
  return state;
}

function commit(next: StoredChats) {
  state = pruneChats(ensureActive(next));
  snapshot = buildSnapshot(state, snapshot?.storageWarning ?? null);
  listeners.forEach((listener) => listener());
  void persist(state);
}

async function persist(chats: StoredChats) {
  const seq = ++persistSeq;
  const saved = await saveChatsToDb(chats);
  if (seq !== persistSeq) return;
  if (saved) {
    state = saved;
    snapshot = buildSnapshot(saved, null);
  } else if (state) {
    snapshot = buildSnapshot(state, STORAGE_WARNING);
  }
  listeners.forEach((listener) => listener());
}

function ensureActive(chats: StoredChats): StoredChats {
  if (chats.sessions.some((session) => session.id === chats.activeId)) {
    return chats;
  }
  const first = chats.sessions[0];
  if (first) return { ...chats, activeId: first.id };
  return freshChats();
}

function buildSnapshot(
  chats: StoredChats,
  storageWarning: string | null,
): ChatStoreSnapshot {
  const active =
    chats.sessions.find((session) => session.id === chats.activeId) ??
    PENDING_SESSION;
  return {
    ready: true,
    active,
    sessions: chats.sessions.filter((session) => session.messages.length > 0),
    storageWarning,
  };
}
