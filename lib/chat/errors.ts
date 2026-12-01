import type { ChatError, ChatErrorCode } from "@/lib/chat/types";

const CHAT_ERROR_CODES = new Set<ChatErrorCode>([
  "unauthorized",
  "forbidden",
  "rate_limited",
  "server_error",
  "bad_request",
  "unavailable",
]);

export class ChatStreamError extends Error {
  readonly code: ChatErrorCode;
  readonly retryable: boolean;

  constructor(error: ChatError) {
    super(error.message);
    this.name = "ChatStreamError";
    this.code = error.code;
    this.retryable = error.retryable;
  }

  toJSON(): ChatError {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
    };
  }
}

export function isChatError(value: unknown): value is ChatError {
  if (!isRecord(value)) return false;
  return (
    typeof value.code === "string" &&
    CHAT_ERROR_CODES.has(value.code as ChatErrorCode) &&
    typeof value.message === "string" &&
    typeof value.retryable === "boolean"
  );
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

export function chatErrorFromStatus(status: number): ChatError {
  if (status === 401) {
    return {
      code: "unauthorized",
      message:
        "API 키를 확인하지 못했습니다. 키를 확인한 뒤 다시 시도해 주세요.",
      retryable: true,
    };
  }
  if (status === 403) {
    return {
      code: "forbidden",
      message:
        "이 모델에 접근할 수 없습니다. 권한을 확인한 뒤 다시 시도해 주세요.",
      retryable: true,
    };
  }
  if (status === 429) {
    return {
      code: "rate_limited",
      message:
        "요청이 많아 잠시 응답할 수 없습니다. 잠시 후 다시 시도해 주세요.",
      retryable: true,
    };
  }
  if (status >= 500) {
    return {
      code: "server_error",
      message:
        "Gemini 서버에 문제가 있습니다. 잠시 후 다시 시도해 주세요.",
      retryable: true,
    };
  }
  if (status >= 400) {
    return {
      code: "bad_request",
      message:
        "요청을 처리하지 못했습니다. 메시지와 모델 설정을 확인한 뒤 다시 시도해 주세요.",
      retryable: true,
    };
  }
  return {
    code: "unavailable",
    message: "응답을 받지 못했습니다. 다시 시도해 주세요.",
    retryable: true,
  };
}

export function httpStatusForChatError(error: ChatError): number {
  switch (error.code) {
    case "unauthorized":
      return 401;
    case "forbidden":
      return 403;
    case "rate_limited":
      return 429;
    case "bad_request":
      return 400;
    case "server_error":
      return 502;
    case "unavailable":
      return 503;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
