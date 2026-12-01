import type { ChatError, ChatMessage, ChatTurn } from "@/lib/chat/types";

const MAX_TURNS = 40;
const MAX_CHARS = 16_000;

export type ParsedChatRequest =
  | { ok: true; turns: ChatTurn[] }
  | { ok: false; error: ChatError };

export function parseChatRequest(body: unknown): ParsedChatRequest {
  if (!isRecord(body) || !Array.isArray(body.messages)) {
    return invalid("메시지 형식이 올바르지 않습니다.");
  }
  if (body.messages.length === 0 || body.messages.length > MAX_TURNS) {
    return invalid("한 번에 보낼 수 있는 메시지 수를 확인해 주세요.");
  }

  const turns: ChatTurn[] = [];
  for (const item of body.messages) {
    if (
      !isRecord(item) ||
      (item.role !== "user" && item.role !== "assistant") ||
      typeof item.content !== "string"
    ) {
      return invalid("메시지 형식이 올바르지 않습니다.");
    }
    if (item.content.length > MAX_CHARS) {
      return invalid("메시지가 너무 깁니다. 짧게 나누어 다시 시도해 주세요.");
    }
    turns.push({ role: item.role, content: item.content });
  }

  const last = turns[turns.length - 1];
  if (!last || last.role !== "user" || !last.content.trim()) {
    return invalid("보낼 메시지를 입력해 주세요.");
  }

  return { ok: true, turns };
}

export function toRequestTurns(messages: ChatMessage[]): ChatTurn[] {
  const turns = messages
    .filter((message) => message.content.trim().length > 0)
    .map((message) => ({ role: message.role, content: message.content }));
  const recent = turns.slice(-MAX_TURNS);
  while (recent[0]?.role === "assistant") recent.shift();
  return recent;
}

function invalid(message: string): ParsedChatRequest {
  return {
    ok: false,
    error: { code: "bad_request", message, retryable: false },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
