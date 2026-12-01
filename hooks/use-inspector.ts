"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { connectServer, disconnectServer, refreshCapabilities } from "@/lib/mcp/api-client";
import {
  forgetConnected,
  getConnectionsServerSnapshot,
  getConnectionsSnapshot,
  rememberConnected,
  removeConnection,
  setConnection,
  subscribeConnections,
} from "@/lib/mcp/connection-store";
import { McpRequestError } from "@/lib/mcp/errors";
import {
  getServersServerSnapshot,
  getServersSnapshot,
  subscribeServers,
  updateServers,
} from "@/lib/mcp/server-store";
import type { ConnectionState, McpServerConfig } from "@/lib/mcp/types";

const DISCONNECTED: ConnectionState = { status: "disconnected" };

export function useInspector() {
  const { ready, servers, storageWarning } = useSyncExternalStore(
    subscribeServers,
    getServersSnapshot,
    getServersServerSnapshot,
  );
  const connections = useSyncExternalStore(
    subscribeConnections,
    getConnectionsSnapshot,
    getConnectionsServerSnapshot,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const controllers = useRef(new Map<string, AbortController>());

  const resetConnection = useCallback((server: McpServerConfig) => {
    controllers.current.get(server.id)?.abort();
    controllers.current.delete(server.id);
    forgetConnected(server.id);
    setConnection(server.id, DISCONNECTED);
    void disconnectServer(server);
  }, []);

  const connect = useCallback(async (server: McpServerConfig) => {
    controllers.current.get(server.id)?.abort();
    const controller = new AbortController();
    controllers.current.set(server.id, controller);
    setConnection(server.id, { status: "connecting" });
    try {
      const { info, capabilities } = await connectServer(server, controller.signal);
      rememberConnected(server.id);
      setConnection(server.id, { status: "connected", info, capabilities });
    } catch (error) {
      if (controller.signal.aborted) {
        // 사용자가 취소/해제한 경우. resetConnection이 상태를 덮어쓴다.
        return;
      }
      setConnection(server.id, toErrorState(error));
    } finally {
      if (controllers.current.get(server.id) === controller) {
        controllers.current.delete(server.id);
      }
    }
  }, []);

  const refresh = useCallback(async (server: McpServerConfig) => {
    const controller = new AbortController();
    setRefreshing(true);
    try {
      const { info, capabilities } = await refreshCapabilities(server, controller.signal);
      rememberConnected(server.id);
      setConnection(server.id, { status: "connected", info, capabilities });
    } catch (error) {
      setConnection(server.id, toErrorState(error));
    } finally {
      setRefreshing(false);
    }
  }, []);

  const saveServer = useCallback(
    (server: McpServerConfig) => {
      const previous = getServersSnapshot().servers.find((item) => item.id === server.id);
      if (previous) resetConnection(previous);
      updateServers((list) =>
        previous
          ? list.map((item) => (item.id === server.id ? server : item))
          : [...list, server],
      );
      setSelectedId(server.id);
    },
    [resetConnection],
  );

  const removeServer = useCallback(
    (server: McpServerConfig) => {
      resetConnection(server);
      updateServers((list) => list.filter((item) => item.id !== server.id));
      removeConnection(server.id);
      setSelectedId((current) => (current === server.id ? null : current));
    },
    [resetConnection],
  );

  const importServers = useCallback(
    (incoming: McpServerConfig[]) => {
      const names = new Set(incoming.map((item) => item.name));
      getServersSnapshot()
        .servers.filter((item) => names.has(item.name))
        .forEach((item) => {
          resetConnection(item);
          removeConnection(item.id);
        });
      updateServers((list) => [...list.filter((item) => !names.has(item.name)), ...incoming]);
      if (incoming[0]) setSelectedId(incoming[0].id);
    },
    [resetConnection],
  );

  const selected = servers.find((item) => item.id === selectedId) ?? servers[0] ?? null;

  return {
    ready,
    servers,
    storageWarning,
    selected,
    refreshing,
    connectionOf: (id: string) => connections[id] ?? DISCONNECTED,
    select: setSelectedId,
    connect,
    disconnect: resetConnection,
    refresh,
    saveServer,
    removeServer,
    importServers,
  };
}

function toErrorState(error: unknown): ConnectionState {
  if (error instanceof McpRequestError) {
    return { status: "error", message: error.error.message, detail: error.error.detail };
  }
  return { status: "error", message: "서버에 연결하지 못했습니다." };
}
