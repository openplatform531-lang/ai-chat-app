import "server-only";

import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { ZodError } from "zod";

import { mcpErrorFromStatus, type McpApiError } from "@/lib/mcp/errors";
import { SessionError, StdioDisabledError } from "@/lib/mcp/server/pool";

export function toMcpApiError(error: unknown): McpApiError {
  const stderr = error instanceof SessionError ? error.stderr : "";
  const cause = error instanceof SessionError ? error.cause : error;
  const result =
    error instanceof SessionError && isConnectionClosed(cause)
      ? {
          code: "unavailable" as const,
          message: "서버가 연결 전에 종료되었습니다. 명령, 인자, 환경 변수를 확인해 주세요.",
          retryable: true,
        }
      : classify(cause);
  return stderr ? { ...result, detail: joinDetail(result.detail, stderr) } : result;
}

function classify(error: unknown): McpApiError {
  if (error instanceof StdioDisabledError) {
    return {
      code: "forbidden",
      message:
        "이 환경에서는 STDIO 서버를 실행할 수 없습니다. 로컬 개발 환경에서 사용하거나 MCP_ALLOW_STDIO=true를 설정하세요.",
      retryable: false,
    };
  }
  if (error instanceof ZodError) {
    return { code: "bad_request", message: "요청 형식이 올바르지 않습니다.", retryable: false };
  }
  if (error instanceof UnauthorizedError) return mcpErrorFromStatus(401);
  if (error instanceof StreamableHTTPError && error.code && error.code >= 400) {
    return { ...mcpErrorFromStatus(error.code), detail: error.message };
  }
  if (error instanceof McpError) {
    if (error.code === ErrorCode.RequestTimeout) {
      return {
        code: "unavailable",
        message: "MCP 서버 응답 시간이 초과되었습니다. 다시 시도해 주세요.",
        retryable: true,
      };
    }
    if (error.code === ErrorCode.ConnectionClosed) {
      return {
        code: "unavailable",
        message: "MCP 서버 연결이 끊어졌습니다. 다시 연결해 주세요.",
        retryable: true,
        detail: error.message,
      };
    }
    return { code: "bad_request", message: error.message, retryable: true };
  }

  const systemCode = systemErrorCode(error);
  if (systemCode === "ENOENT") {
    return {
      code: "bad_request",
      message: "실행할 명령을 찾을 수 없습니다. 명령 이름과 PATH를 확인해 주세요.",
      retryable: true,
      detail: messageOf(error),
    };
  }
  if (systemCode === "ECONNREFUSED" || systemCode === "ENOTFOUND" || systemCode === "ETIMEDOUT") {
    return {
      code: "unavailable",
      message: "MCP 서버에 연결할 수 없습니다. URL과 서버 실행 상태를 확인해 주세요.",
      retryable: true,
      detail: systemCode,
    };
  }

  return {
    code: "unavailable",
    message: "MCP 서버와 통신하지 못했습니다.",
    retryable: true,
    detail: messageOf(error),
  };
}

function isConnectionClosed(error: unknown) {
  return error instanceof McpError && error.code === ErrorCode.ConnectionClosed;
}

function systemErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && "code" in current && typeof current.code === "string") {
      return current.code;
    }
    current = current instanceof Error ? current.cause : undefined;
  }
  return undefined;
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function joinDetail(detail: string | undefined, stderr: string) {
  return detail ? `${detail}\n\n${stderr}` : stderr;
}
