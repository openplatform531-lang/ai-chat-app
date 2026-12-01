import {
  loadServersFromDb,
  migrateLocalServersIfNeeded,
  saveServersToDb,
} from "@/lib/mcp/server-db";
import type { McpServerConfig } from "@/lib/mcp/types";

const STORAGE_WARNING = "서버 목록을 클라우드에 저장하지 못했습니다.";

export type ServerStoreSnapshot = {
  ready: boolean;
  servers: McpServerConfig[];
  storageWarning: string | null;
};

const SERVER_SNAPSHOT: ServerStoreSnapshot = {
  ready: false,
  servers: [],
  storageWarning: null,
};

const listeners = new Set<() => void>();
let snapshot: ServerStoreSnapshot | null = null;
let hydrateStarted = false;
let persistSeq = 0;

export function subscribeServers(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getServersServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function getServersSnapshot(): ServerStoreSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  ensureHydrate();
  return snapshot ?? SERVER_SNAPSHOT;
}

export function updateServers(recipe: (servers: McpServerConfig[]) => McpServerConfig[]) {
  const current = getServersSnapshot();
  if (!current.ready) return;
  const next = recipe(current.servers);
  snapshot = { ready: true, servers: next, storageWarning: snapshot?.storageWarning ?? null };
  listeners.forEach((listener) => listener());
  void persist(next);
}

function ensureHydrate() {
  if (hydrateStarted) return;
  hydrateStarted = true;
  void hydrate();
}

async function hydrate() {
  try {
    await migrateLocalServersIfNeeded();
    const servers = await loadServersFromDb();
    snapshot = { ready: true, servers, storageWarning: null };
  } catch (error) {
    const detail =
      error instanceof Error && error.message
        ? error.message
        : STORAGE_WARNING;
    snapshot = { ready: true, servers: [], storageWarning: detail };
  }
  listeners.forEach((listener) => listener());
}

async function persist(servers: McpServerConfig[]) {
  const seq = ++persistSeq;
  const saved = await saveServersToDb(servers);
  if (seq !== persistSeq || !snapshot) return;
  snapshot = {
    ready: true,
    servers: snapshot.servers,
    storageWarning: saved ? null : STORAGE_WARNING,
  };
  listeners.forEach((listener) => listener());
}
