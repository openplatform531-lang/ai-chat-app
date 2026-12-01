import {
  ChatStreamError,
  chatErrorFromStatus,
  isAbortError,
  isChatError,
} from "@/lib/chat/errors";
import { consumeSseBuffer, type SseEvent } from "@/lib/chat/sse";
import type { ChatTurn, ToolCallImage, ToolCallRecord } from "@/lib/chat/types";
import type { McpServerConfig } from "@/lib/mcp/types";

export type StreamHandlers = {
  onModel?: (model: string) => void;
  onDelta: (text: string) => void;
  onToolCall: (call: ToolCallRecord) => void;
  onToolResult: (
    id: string,
    output: string,
    isError: boolean,
    images?: ToolCallImage[],
  ) => void;
};

export async function readChatStream(
  turns: ChatTurn[],
  mcpServers: McpServerConfig[],
  signal: AbortSignal,
  handlers: StreamHandlers,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/chat/stream", {
      method: "POST",
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages: turns, mcpServers }),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ChatStreamError({
      code: "unavailable",
      message:
        "서버에 연결하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.",
      retryable: true,
    });
  }

  if (!response.ok) {
    throw new ChatStreamError(await readHttpError(response));
  }
  if (!response.body) {
    throw new ChatStreamError({
      code: "unavailable",
      message: "응답 스트림을 시작하지 못했습니다. 다시 시도해 주세요.",
      retryable: true,
    });
  }

  const headerModel = response.headers.get("X-Gemini-Model")?.trim();
  if (headerModel) handlers.onModel?.(headerModel);

  await readSseBody(response.body, handlers);
}

async function readHttpError(response: Response) {
  try {
    const body: unknown = await response.json();
    if (isChatError(body)) return body;
  } catch {
    // 상태 코드로 사용자 메시지를 만든다.
  }
  return chatErrorFromStatus(response.status);
}

async function readSseBody(
  body: ReadableStream<Uint8Array>,
  handlers: StreamHandlers,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let sawDone = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const consumed = consumeSseBuffer(buffer);
      buffer = consumed.rest;
      sawDone = applyEvents(consumed.events, handlers) || sawDone;
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const consumed = consumeSseBuffer(`${buffer}\n\n`);
      sawDone = applyEvents(consumed.events, handlers) || sawDone;
    }
  } catch (error) {
    if (isAbortError(error) || error instanceof ChatStreamError) throw error;
    throw new ChatStreamError({
      code: "unavailable",
      message: "응답 스트림이 중간에 끊겼습니다. 다시 시도해 주세요.",
      retryable: true,
    });
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  if (!sawDone) {
    throw new ChatStreamError({
      code: "unavailable",
      message: "응답 스트림이 중간에 끊겼습니다. 다시 시도해 주세요.",
      retryable: true,
    });
  }
}

function applyEvents(events: SseEvent[], handlers: StreamHandlers) {
  let sawDone = false;
  for (const event of events) {
    const payload = parseJson(event.data);
    if (event.event === "model") {
      if (isRecord(payload) && typeof payload.name === "string" && payload.name) {
        handlers.onModel?.(payload.name);
      }
      continue;
    }
    if (event.event === "delta") {
      if (isRecord(payload) && typeof payload.text === "string" && payload.text) {
        handlers.onDelta(payload.text);
      }
      continue;
    }
    if (event.event === "tool-call") {
      if (isRecord(payload) && typeof payload.id === "string" && typeof payload.name === "string") {
        handlers.onToolCall({
          id: payload.id,
          server: typeof payload.server === "string" ? payload.server : "",
          name: payload.name,
          args: isRecord(payload.args) ? payload.args : {},
          status: "running",
        });
      }
      continue;
    }
    if (event.event === "tool-result") {
      if (isRecord(payload) && typeof payload.id === "string") {
        handlers.onToolResult(
          payload.id,
          typeof payload.output === "string" ? payload.output : "",
          payload.isError === true,
          parseImages(payload.images),
        );
      }
      continue;
    }
    if (event.event === "error") {
      if (isChatError(payload)) throw new ChatStreamError(payload);
      throw new ChatStreamError({
        code: "server_error",
        message: "응답을 받지 못했습니다. 다시 시도해 주세요.",
        retryable: true,
      });
    }
    if (event.event === "done") sawDone = true;
  }
  return sawDone;
}

function parseJson(data: string): unknown {
  try {
    return JSON.parse(data) as unknown;
  } catch {
    return null;
  }
}

function parseImages(value: unknown): ToolCallImage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const images = value.flatMap((item) => {
    if (!isRecord(item) || typeof item.src !== "string" || !item.src) return [];
    return [
      {
        src: item.src,
        mimeType: typeof item.mimeType === "string" ? item.mimeType : undefined,
        alt: typeof item.alt === "string" ? item.alt : undefined,
      },
    ];
  });
  return images.length > 0 ? images : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
