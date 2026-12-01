import {
  migrateLocalPreferencesIfNeeded,
  saveConnectedServerIds,
  saveToolsEnabled,
} from "@/lib/mcp/preferences-db";
import { getServersSnapshot } from "@/lib/mcp/server-store";
import type { ConnectionState, McpServerConfig } from "@/lib/mcp/types";

type Connections = Record<string, ConnectionState>;

export type PreferencesSnapshot = {
  ready: boolean;
  toolsEnabled: boolean;
  connectedIds: string[];
};

const EMPTY: Connections = {};
const listeners = new Set<() => void>();
const preferenceListeners = new Set<() => void>();

let connections: Connections = EMPTY;
let toolsEnabled = true;
let desiredIds = new Set<string>();
let preferencesReady = false;
let hydrateStarted = false;
let preferencesSnapshot: PreferencesSnapshot | null = null;

const PREFERENCES_PENDING: PreferencesSnapshot = {
  ready: false,
  toolsEnabled: true,
  connectedIds: [],
};

export function subscribeConnections(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function subscribeToolsEnabled(listener: () => void) {
  preferenceListeners.add(listener);
  return () => preferenceListeners.delete(listener);
}

export function subscribePreferences(listener: () => void) {
  preferenceListeners.add(listener);
  return () => preferenceListeners.delete(listener);
}

export function getConnectionsSnapshot() {
  return connections;
}

export function getConnectionsServerSnapshot() {
  return EMPTY;
}

export function getToolsEnabledSnapshot() {
  ensureHydrate();
  return toolsEnabled;
}

export function getToolsEnabledServerSnapshot() {
  return true;
}

export function getPreferencesSnapshot(): PreferencesSnapshot {
  if (typeof window === "undefined") return PREFERENCES_PENDING;
  ensureHydrate();
  return preferencesSnapshot ?? PREFERENCES_PENDING;
}

export function getPreferencesServerSnapshot() {
  return PREFERENCES_PENDING;
}

export function setToolsEnabled(enabled: boolean) {
  ensureHydrate();
  if (!preferencesReady) return;
  toolsEnabled = enabled;
  publishPreferences();
  void saveToolsEnabled(enabled);
}

/** 연결 상태만 바꾼다. 새로고침 복구 목록은 건드리지 않는다. */
export function setConnection(id: string, state: ConnectionState) {
  connections = { ...connections, [id]: state };
  listeners.forEach((listener) => listener());
}

/** 새로고침 직후 UI가 '연결 안 됨'으로 깜빡이지 않게 connecting으로 표시 */
export function markReconnectPending(ids: string[]) {
  let changed = false;
  const next = { ...connections };
  for (const id of ids) {
    const status = next[id]?.status;
    if (status === "connected" || status === "connecting") continue;
    next[id] = { status: "connecting" };
    changed = true;
  }
  if (!changed) return;
  connections = next;
  listeners.forEach((listener) => listener());
}

export function removeConnection(id: string) {
  if (!(id in connections)) return;
  const next = { ...connections };
  delete next[id];
  connections = next;
  forgetConnected(id);
  listeners.forEach((listener) => listener());
}

/** 사용자가 연결에 성공했을 때 — 새로고침 후에도 다시 붙일 대상으로 저장 */
export function rememberConnected(id: string) {
  ensureHydrate();
  if (!preferencesReady) return;
  if (desiredIds.has(id)) return;
  desiredIds = new Set(desiredIds).add(id);
  publishPreferences();
  void saveConnectedServerIds([...desiredIds]);
}

/** 사용자가 연결 해제/삭제했을 때만 복구 목록에서 제거 */
export function forgetConnected(id: string) {
  ensureHydrate();
  if (!preferencesReady) return;
  if (!desiredIds.has(id)) return;
  const next = new Set(desiredIds);
  next.delete(id);
  desiredIds = next;
  publishPreferences();
  void saveConnectedServerIds([...desiredIds]);
}

export function readPersistedConnectedIds(): string[] {
  ensureHydrate();
  return [...desiredIds];
}

export function getConnectedServers(): McpServerConfig[] {
  return getServersSnapshot().servers.filter(
    (server) => connections[server.id]?.status === "connected",
  );
}

export function getChatMcpServers(): McpServerConfig[] {
  if (!getToolsEnabledSnapshot()) return [];
  return getConnectedServers();
}

function ensureHydrate() {
  if (typeof window === "undefined" || hydrateStarted) return;
  hydrateStarted = true;
  void hydrate();
}

async function hydrate() {
  try {
    const prefs = await migrateLocalPreferencesIfNeeded();
    toolsEnabled = prefs.toolsEnabled;
    desiredIds = new Set(prefs.connectedServerIds);
  } catch {
    toolsEnabled = true;
    desiredIds = new Set();
  }
  preferencesReady = true;
  publishPreferences();
}

function publishPreferences() {
  preferencesSnapshot = {
    ready: preferencesReady,
    toolsEnabled,
    connectedIds: [...desiredIds],
  };
  preferenceListeners.forEach((listener) => listener());
}
