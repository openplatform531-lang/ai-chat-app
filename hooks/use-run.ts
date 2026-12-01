"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { McpRequestError } from "@/lib/mcp/errors";
import type { RunState } from "@/lib/mcp/types";

export function useRun() {
  const [state, setState] = useState<RunState>({ status: "idle" });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(async (task: (signal: AbortSignal) => Promise<unknown>) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const startedAt = performance.now();
    setState({ status: "running" });
    try {
      const result = await task(current.signal);
      setState({
        status: "success",
        result,
        durationMs: Math.round(performance.now() - startedAt),
        isError: hasErrorFlag(result),
      });
    } catch (error) {
      if (current.signal.aborted) {
        setState({ status: "error", message: "요청을 취소했습니다." });
        return;
      }
      setState(
        error instanceof McpRequestError
          ? { status: "error", message: error.error.message, detail: error.error.detail }
          : { status: "error", message: "요청을 처리하지 못했습니다." },
      );
    }
  }, []);

  const cancel = useCallback(() => controller.current?.abort(), []);

  return { state, run, cancel };
}

function hasErrorFlag(result: unknown) {
  return typeof result === "object" && result !== null && "isError" in result && result.isError === true;
}
