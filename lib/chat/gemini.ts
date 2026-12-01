import {
  ApiError,
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type FunctionResponse,
  type GenerateContentConfig,
  type Part,
} from "@google/genai";

import {
  ChatStreamError,
  chatErrorFromStatus,
  isAbortError,
} from "@/lib/chat/errors";
import {
  isGeminiFailoverError,
  resolveGeminiModelCandidates,
} from "@/lib/chat/model-fallback";
import type { ChatError, ChatTurn } from "@/lib/chat/types";
import { parseToolPayload } from "@/lib/mcp/content-media";
import type { ChatToolset } from "@/lib/mcp/server/chat-tools";

type GeminiConfig = {
  apiKey: string;
  model: string;
};

export type ChatStreamEvent =
  | { type: "model"; name: string }
  | { type: "delta"; text: string }
  | {
      type: "tool-call";
      id: string;
      server: string;
      name: string;
      args: Record<string, unknown>;
    }
  | {
      type: "tool-result";
      id: string;
      output: string;
      isError: boolean;
      images?: { src: string; mimeType?: string; alt?: string }[];
    };

export function readGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model =
    process.env.GEMINI_MODEL?.trim() || process.env.LLM_MODEL?.trim();
  if (!apiKey || !model) return null;
  return { apiKey, model };
}

export async function openGeminiChatStream(input: {
  apiKey: string;
  model: string;
  turns: ChatTurn[];
  toolset: ChatToolset | null;
  signal: AbortSignal;
}): Promise<{
  model: string;
  events: AsyncGenerator<ChatStreamEvent>;
  first: IteratorResult<ChatStreamEvent>;
}> {
  const models = resolveGeminiModelCandidates(input.model);
  let lastError: unknown;

  for (const model of models) {
    const events = streamGeminiChat({
      apiKey: input.apiKey,
      model,
      turns: input.turns,
      toolset: input.toolset,
      signal: input.signal,
    });

    try {
      const first = await events.next();
      if (model !== input.model) {
        console.warn(`chat stream failover: ${input.model} -> ${model}`);
      }
      return { model, events, first };
    } catch (error) {
      lastError = error;
      if (input.signal.aborted || isAbortError(error)) throw error;
      if (!isGeminiFailoverError(error)) throw error;
      console.warn(
        `chat stream model unavailable (${model}), trying next fallback`,
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini model fallbacks failed.");
}

export async function* streamGeminiChat(input: {
  apiKey: string;
  model: string;
  turns: ChatTurn[];
  toolset: ChatToolset | null;
  signal: AbortSignal;
}): AsyncGenerator<ChatStreamEvent> {
  const contents = toGeminiContents(input.turns);
  if (contents.length === 0) {
    throw new ChatStreamError({
      code: "bad_request",
      message: "보낼 메시지를 입력해 주세요.",
      retryable: false,
    });
  }

  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  const config: GenerateContentConfig = {
    abortSignal: input.signal,
    ...(input.toolset && {
      tools: input.toolset.tools,
      automaticFunctionCalling: { maximumRemoteCalls: 8 },
    }),
  };

  const response = await ai.models.generateContentStream({
    model: input.model,
    contents,
    config,
  });

  const pending = new Map<string, string>();

  for await (const chunk of response) {
    if (input.signal.aborted) return;
    for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
      if (part.functionCall) {
        yield* emitToolCall(part.functionCall, input.toolset, pending);
        continue;
      }
      if (part.functionResponse) {
        yield emitToolResult(part.functionResponse, pending);
        continue;
      }
      if (part.text && !part.thought) {
        yield { type: "delta", text: part.text };
      }
    }
  }
}

export function toChatError(error: unknown): ChatError {
  if (error instanceof ChatStreamError) return error.toJSON();
  if (error instanceof ApiError) return chatErrorFromStatus(error.status);
  if (isAbortError(error)) {
    return {
      code: "unavailable",
      message: "응답 생성을 중지했습니다.",
      retryable: true,
    };
  }
  return {
    code: "unavailable",
    message: "응답을 받지 못했습니다. 다시 시도해 주세요.",
    retryable: true,
  };
}

export function logChatFailure(error: unknown) {
  const status = error instanceof ApiError ? error.status : undefined;
  console.error(status ? `chat stream failed: ${status}` : "chat stream failed");
}

function* emitToolCall(
  call: FunctionCall,
  toolset: ChatToolset | null,
  pending: Map<string, string>,
): Generator<ChatStreamEvent> {
  const name = call.name ?? "";
  const id = call.id ?? `${name}-${pending.size + 1}`;
  pending.set(name, id);
  yield {
    type: "tool-call",
    id,
    server: toolset?.ownerOf(name) ?? "",
    name,
    args: (call.args ?? {}) as Record<string, unknown>,
  };
}

function emitToolResult(
  response: FunctionResponse,
  pending: Map<string, string>,
): ChatStreamEvent {
  const name = response.name ?? "";
  const id = pending.get(name) ?? crypto.randomUUID();
  pending.delete(name);
  const payload = response.response;
  const isError = isToolError(payload);
  const parsed = parseToolPayload(payload);
  return {
    type: "tool-result",
    id,
    isError,
    output: parsed.text,
    ...(parsed.images.length > 0 && { images: parsed.images }),
  };
}

function isToolError(payload: unknown) {
  return typeof payload === "object" && payload !== null && "error" in payload;
}

function toGeminiContents(turns: ChatTurn[]): Content[] {
  const contents: Content[] = [];
  for (const turn of turns) {
    const text = turn.content.trim();
    if (!text) continue;
    const role = turn.role === "assistant" ? "model" : "user";
    const previous = contents[contents.length - 1];
    if (previous?.role === role) {
      const previousText = previous.parts?.[0]?.text ?? "";
      previous.parts = [{ text: `${previousText}\n\n${text}` }] as Part[];
      continue;
    }
    contents.push({ role, parts: [{ text }] });
  }
  return contents;
}
