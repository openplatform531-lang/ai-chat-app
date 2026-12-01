import { httpStatusForChatError } from "@/lib/chat/errors";
import type { McpApiError } from "@/lib/mcp/errors";
import { isMcpAction } from "@/lib/mcp/schema";
import { runAction } from "@/lib/mcp/server/operations";
import { toMcpApiError } from "@/lib/mcp/server/to-error";

export const maxDuration = 60;

export async function POST(request: Request, ctx: RouteContext<"/api/mcp/[action]">) {
  const { action } = await ctx.params;
  if (!isMcpAction(action)) {
    return jsonError({ code: "bad_request", message: "알 수 없는 요청입니다.", retryable: false });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError({
      code: "bad_request",
      message: "요청 형식이 올바르지 않습니다.",
      retryable: false,
    });
  }

  try {
    return Response.json(await runAction(action, body, request.signal));
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    const mcpError = toMcpApiError(error);
    if (mcpError.code === "unavailable" || mcpError.code === "server_error") {
      console.error(`[mcp] ${action} failed: ${mcpError.message}`);
    }
    return jsonError(mcpError);
  }
}

function jsonError(error: McpApiError) {
  return Response.json(error, { status: httpStatusForChatError(error) });
}
