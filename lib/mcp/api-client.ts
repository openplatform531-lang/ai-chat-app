import { isAbortError } from "@/lib/chat/errors";
import { isMcpApiError, mcpErrorFromStatus, McpRequestError } from "@/lib/mcp/errors";
import type { McpAction } from "@/lib/mcp/schema";
import type { McpServerConfig, ServerCapabilities, ServerInfo } from "@/lib/mcp/types";

export type ConnectResult = { info: ServerInfo; capabilities: ServerCapabilities };

export function connectServer(server: McpServerConfig, signal: AbortSignal) {
  return post<ConnectResult>("connect", { server }, signal);
}

export function refreshCapabilities(server: McpServerConfig, signal: AbortSignal) {
  return post<ConnectResult>("capabilities", { server }, signal);
}

export function disconnectServer(server: McpServerConfig) {
  return post<{ ok: true }>("disconnect", { server }).catch(() => undefined);
}

export function callTool(
  server: McpServerConfig,
  name: string,
  args: Record<string, unknown>,
  signal: AbortSignal,
) {
  return post<unknown>("call-tool", { server, name, arguments: args }, signal);
}

export function readResource(server: McpServerConfig, uri: string, signal: AbortSignal) {
  return post<unknown>("read-resource", { server, uri }, signal);
}

export function getPrompt(
  server: McpServerConfig,
  name: string,
  args: Record<string, string>,
  signal: AbortSignal,
) {
  return post<unknown>("get-prompt", { server, name, arguments: args }, signal);
}

async function post<T>(action: McpAction, body: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/mcp/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new McpRequestError({
      code: "unavailable",
      message: "앱 서버에 연결하지 못했습니다. 네트워크를 확인해 주세요.",
      retryable: true,
    });
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new McpRequestError(
      isMcpApiError(payload) ? payload : mcpErrorFromStatus(response.status),
    );
  }
  return payload as T;
}
