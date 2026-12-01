import "server-only";

import { mcpToTool, type CallableTool } from "@google/genai";

import { ChatStreamError } from "@/lib/chat/errors";
import { getSession } from "@/lib/mcp/server/pool";
import { toMcpApiError } from "@/lib/mcp/server/to-error";
import type { McpServerConfig } from "@/lib/mcp/types";

const CALL_TIMEOUT_MS = 45_000;

export type ChatToolset = {
  tools: CallableTool[];
  ownerOf: (toolName: string) => string;
};

export async function loadChatToolset(
  servers: McpServerConfig[],
  signal: AbortSignal,
): Promise<ChatToolset | null> {
  if (servers.length === 0) return null;

  const sessions = await Promise.all(
    servers.map(async (server) => {
      try {
        const session = await getSession(server, { signal });
        return { server, session };
      } catch (error) {
        console.warn(`[mcp] chat connect failed (${server.name}): ${toMcpApiError(error).message}`);
        return null;
      }
    }),
  );

  const live = sessions.filter((item): item is NonNullable<typeof item> => item !== null);
  if (live.length === 0) {
    throw new ChatStreamError({
      code: "unavailable",
      message: "연결된 MCP 서버에 다시 붙지 못했습니다. Inspector에서 연결을 확인해 주세요.",
      retryable: true,
    });
  }

  const ownerByTool = new Map<string, string>();
  for (const { server, session } of live) {
    if (!session.client.getServerCapabilities()?.tools) continue;
    const { tools } = await session.client.listTools(undefined, {
      signal,
      timeout: CALL_TIMEOUT_MS,
    });
    for (const tool of tools) {
      const previous = ownerByTool.get(tool.name);
      if (previous && previous !== server.name) {
        throw new ChatStreamError({
          code: "bad_request",
          message: `도구 이름 "${tool.name}"이(가) "${previous}"와 "${server.name}"에 중복됩니다. 채팅에서 한쪽 서버만 활성화해 주세요.`,
          retryable: false,
        });
      }
      ownerByTool.set(tool.name, server.name);
    }
  }

  if (ownerByTool.size === 0) {
    throw new ChatStreamError({
      code: "bad_request",
      message: "활성화된 MCP 서버에 사용할 수 있는 Tools가 없습니다.",
      retryable: false,
    });
  }

  const clients = live.map((item) => item.session.client);
  return {
    tools: [mcpToTool(...clients, { timeout: CALL_TIMEOUT_MS })],
    ownerOf: (toolName) => ownerByTool.get(toolName) ?? "",
  };
}
