"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { connectServer, refreshCapabilities } from "@/lib/mcp/api-client";
import {
  forgetConnected,
  getPreferencesServerSnapshot,
  getPreferencesSnapshot,
  getConnectionsSnapshot,
  markReconnectPending,
  setConnection,
  subscribePreferences,
} from "@/lib/mcp/connection-store";
import { McpRequestError } from "@/lib/mcp/errors";
import { missingSecretKeys } from "@/lib/mcp/server-storage";
import {
  getServersServerSnapshot,
  getServersSnapshot,
  subscribeServers,
} from "@/lib/mcp/server-store";
import type { ConnectionState, McpServerConfig } from "@/lib/mcp/types";

/**
 * 새로고침·페이지 이동 후에도 이전에 연결했던 MCP 서버를 다시 붙인다.
 * Next 서버 프로세스가 살아 있으면 global 풀 세션을 재사용하고, 없으면 새로 연결한다.
 */
export function useMcpLifecycle() {
  const preferences = useSyncExternalStore(
    subscribePreferences,
    getPreferencesSnapshot,
    getPreferencesServerSnapshot,
  );
  const serversSnapshot = useSyncExternalStore(
    subscribeServers,
    getServersSnapshot,
    getServersServerSnapshot,
  );
  const startedRef = useRef(false);

  useEffect(() => {
    if (!preferences.ready || !serversSnapshot.ready || startedRef.current) return;
    startedRef.current = true;

    const wanted = getPreferencesSnapshot().connectedIds;
    if (wanted.length === 0) return;

    const byId = new Map(
      getServersSnapshot().servers.map((server) => [server.id, server]),
    );
    const controllers = new Map<string, AbortController>();

    for (const id of wanted) {
      if (!byId.has(id)) forgetConnected(id);
    }

    const targets = wanted.flatMap((id) => {
      const server = byId.get(id);
      return server ? [server] : [];
    });
    if (targets.length === 0) return;

    markReconnectPending(targets.map((server) => server.id));

    for (const server of targets) {
      const controller = new AbortController();
      controllers.set(server.id, controller);
      void reconnect(server, controller.signal);
    }

    return () => {
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
    };
  }, [preferences.ready, serversSnapshot.ready]);
}

async function reconnect(server: McpServerConfig, signal: AbortSignal) {
  const current = getConnectionsSnapshot()[server.id];
  if (current?.status === "connected") return;

  setConnection(server.id, { status: "connecting" });

  const missing = missingSecretKeys(server);
  if (missing.length > 0) {
    if (!signal.aborted) {
      setConnection(server.id, {
        status: "error",
        message: `비밀값(${missing.join(", ")})이 비어 있어 다시 연결할 수 없습니다. Inspector에서 입력 후 연결하세요.`,
      });
    }
    return;
  }

  try {
    let result;
    try {
      result = await refreshCapabilities(server, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      result = await connectServer(server, signal);
    }
    if (signal.aborted) return;
    setConnection(server.id, {
      status: "connected",
      info: result.info,
      capabilities: result.capabilities,
    });
  } catch (error) {
    if (!signal.aborted) setConnection(server.id, toErrorState(error));
  }
}

function toErrorState(error: unknown): ConnectionState {
  if (error instanceof McpRequestError) {
    return { status: "error", message: error.error.message, detail: error.error.detail };
  }
  return {
    status: "error",
    message: "서버에 다시 연결하지 못했습니다. 연결을 눌러 재시도하세요.",
  };
}
