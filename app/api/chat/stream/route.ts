import { z } from "zod";

import {
  httpStatusForChatError,
  isAbortError,
} from "@/lib/chat/errors";
import {
  logChatFailure,
  openGeminiChatStream,
  readGeminiConfig,
  toChatError,
  type ChatStreamEvent,
} from "@/lib/chat/gemini";
import { parseChatRequest } from "@/lib/chat/history";
import { encodeSseEvent } from "@/lib/chat/sse";
import type { ChatError } from "@/lib/chat/types";
import { serverConfigSchema } from "@/lib/mcp/schema";
import { loadChatToolset } from "@/lib/mcp/server/chat-tools";

export const maxDuration = 60;

const MAX_MCP_SERVERS = 10;

const MISSING_CONFIG: ChatError = {
  code: "unavailable",
  message:
    "서버에 Gemini 설정이 없습니다. GEMINI_API_KEY와 GEMINI_MODEL을 확인해 주세요.",
  retryable: true,
};

const mcpServersSchema = z.array(serverConfigSchema).max(MAX_MCP_SERVERS).optional();

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError({
      code: "bad_request",
      message: "메시지 형식이 올바르지 않습니다.",
      retryable: false,
    });
  }

  const parsed = parseChatRequest(payload);
  if (!parsed.ok) return jsonError(parsed.error);

  const servers = mcpServersSchema.safeParse(
    typeof payload === "object" && payload !== null && "mcpServers" in payload
      ? payload.mcpServers
      : undefined,
  );
  if (!servers.success) {
    return jsonError({
      code: "bad_request",
      message: "MCP 서버 설정 형식이 올바르지 않습니다.",
      retryable: false,
    });
  }

  const config = readGeminiConfig();
  if (!config) return jsonError(MISSING_CONFIG);

  let events: AsyncGenerator<ChatStreamEvent>;
  let first: IteratorResult<ChatStreamEvent>;
  let activeModel = config.model;
  try {
    const toolset = servers.data?.length
      ? await loadChatToolset(servers.data, request.signal)
      : null;
    const opened = await openGeminiChatStream({
      apiKey: config.apiKey,
      model: config.model,
      turns: parsed.turns,
      toolset,
      signal: request.signal,
    });
    events = opened.events;
    first = opened.first;
    activeModel = opened.model;
  } catch (error) {
    if (request.signal.aborted || isAbortError(error)) {
      return new Response(null, { status: 499 });
    }
    logChatFailure(error);
    return jsonError(toChatError(error));
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        const { type, ...data } = event;
        controller.enqueue(encoder.encode(encodeSseEvent(type, data)));
      };

      try {
        send({ type: "model", name: activeModel });
        if (!first.done) send(first.value);
        if (!first.done) {
          for await (const event of events) {
            if (request.signal.aborted) return;
            send(event);
          }
        }
        if (!request.signal.aborted) {
          controller.enqueue(encoder.encode(encodeSseEvent("done", {})));
        }
      } catch (error) {
        if (request.signal.aborted || isAbortError(error)) return;
        logChatFailure(error);
        try {
          controller.enqueue(encoder.encode(encodeSseEvent("error", toChatError(error))));
        } catch {
          return;
        }
      } finally {
        try {
          controller.close();
        } catch {
          // 클라이언트가 이미 연결을 끊은 경우다.
        }
      }
    },
  });

  return new Response(body, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
      "X-Gemini-Model": activeModel,
    },
  });
}

function jsonError(error: ChatError) {
  return Response.json(error, { status: httpStatusForChatError(error) });
}
