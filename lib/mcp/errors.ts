import type { ChatError } from "@/lib/chat/types";

export type McpApiError = ChatError & { detail?: string };

export function isMcpApiError(value: unknown): value is McpApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "message" in value &&
    typeof value.message === "string" &&
    "retryable" in value &&
    typeof value.retryable === "boolean"
  );
}

export class McpRequestError extends Error {
  readonly error: McpApiError;

  constructor(error: McpApiError) {
    super(error.message);
    this.name = "McpRequestError";
    this.error = error;
  }
}

export function mcpErrorFromStatus(status: number): McpApiError {
  if (status === 401) {
    return {
      code: "unauthorized",
      message: "MCP 서버 인증에 실패했습니다. Authorization 헤더나 토큰을 확인해 주세요.",
      retryable: true,
    };
  }
  if (status === 403) {
    return {
      code: "forbidden",
      message: "MCP 서버가 접근을 거부했습니다. 권한을 확인해 주세요.",
      retryable: true,
    };
  }
  if (status === 429) {
    return {
      code: "rate_limited",
      message: "MCP 서버 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
      retryable: true,
    };
  }
  if (status >= 500) {
    return {
      code: "server_error",
      message: "MCP 서버에 문제가 있습니다. 잠시 후 다시 시도해 주세요.",
      retryable: true,
    };
  }
  return {
    code: "bad_request",
    message: "요청을 처리하지 못했습니다. 서버 설정을 확인해 주세요.",
    retryable: true,
  };
}
