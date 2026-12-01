"use client";

import { useSyncExternalStore } from "react";

import {
  getConnectionsServerSnapshot,
  getConnectionsSnapshot,
  getToolsEnabledServerSnapshot,
  getToolsEnabledSnapshot,
  setToolsEnabled,
  subscribeConnections,
  subscribeToolsEnabled,
} from "@/lib/mcp/connection-store";

export function useConnectedServerCount() {
  const connections = useSyncExternalStore(
    subscribeConnections,
    getConnectionsSnapshot,
    getConnectionsServerSnapshot,
  );
  return Object.values(connections).filter((state) => state.status === "connected").length;
}

export function useMcpToolsEnabled() {
  const enabled = useSyncExternalStore(
    subscribeToolsEnabled,
    getToolsEnabledSnapshot,
    getToolsEnabledServerSnapshot,
  );
  return { enabled, setEnabled: setToolsEnabled };
}
