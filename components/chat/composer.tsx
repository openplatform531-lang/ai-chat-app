"use client";

import { useRef, useState } from "react";
import { ArrowUp, Plug, PlugZap, ShieldAlert, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  useConnectedServerCount,
  useMcpToolsEnabled,
} from "@/hooks/use-connected-servers";

type ComposerProps = {
  streaming: boolean;
  storageWarning: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
};

export function Composer({ streaming, storageWarning, onSend, onStop }: ComposerProps) {
  const mcpCount = useConnectedServerCount();
  const { enabled, setEnabled } = useMcpToolsEnabled();
  const toolsActive = enabled && mcpCount > 0;
  const toolsPaused = !enabled && mcpCount > 0;
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canSend = draft.trim().length > 0 && !streaming;
  const slashHint = draft.trimStart().startsWith("/");

  function submit() {
    const text = draft.trim();
    if (!text || streaming) return;
    onSend(text);
    setDraft("");
    textareaRef.current?.focus();
  }

  return (
    <div className="shrink-0 px-4 pb-4">
      {toolsPaused ? (
        <div
          role="status"
          className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-950 dark:text-amber-100"
        >
          <PlugZap className="size-3.5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            MCP 도구가 꺼져 있습니다. 서버는 연결돼 있어도 이 채팅에서는 도구를 호출하지 않습니다.
          </p>
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="shrink-0 border-amber-500/40 bg-background/70"
            onClick={() => setEnabled(true)}
          >
            켜기
          </Button>
        </div>
      ) : null}
      <form
        className="mx-auto w-full max-w-3xl"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="rounded-3xl border border-border bg-card p-2 shadow-lg shadow-foreground/5 transition-shadow focus-within:border-brand/40 focus-within:shadow-brand/10">
          <label className="sr-only" htmlFor="chat-message">
            메시지
          </label>
          <Textarea
            ref={textareaRef}
            id="chat-message"
            name="message"
            rows={1}
            value={draft}
            placeholder="Gemini에게 메시지 보내기"
            aria-describedby={
              slashHint
                ? "chat-slash-hint chat-keys"
                : toolsPaused
                  ? "chat-mcp-off chat-keys"
                  : "chat-keys"
            }
            className="max-h-48 min-h-11 resize-none border-0 bg-transparent px-3 py-2.5 text-[15px] shadow-none focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div className="flex items-center justify-between gap-2 pl-3">
            <p id="chat-keys" className="truncate text-xs text-muted-foreground">
              {slashHint ? (
                <span id="chat-slash-hint">/ 는 역할이나 형식을 지정하는 프롬프트 힌트입니다</span>
              ) : toolsActive ? (
                <span className="inline-flex items-center gap-1">
                  <Plug className="size-3 text-success" aria-hidden />
                  MCP 서버 {mcpCount}개 연결 · 도구 호출 가능 · Enter 전송
                </span>
              ) : toolsPaused ? (
                <span id="chat-mcp-off" className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <PlugZap className="size-3" aria-hidden />
                  MCP 도구 꺼짐 · 도구 없이 응답합니다
                </span>
              ) : (
                "Enter 전송 · Shift+Enter 줄바꿈"
              )}
            </p>
            {streaming ? (
              <Button
                type="button"
                variant="secondary"
                size="icon-lg"
                className="rounded-full"
                aria-label="생성 중지"
                onClick={onStop}
              >
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon-lg"
                className="rounded-full"
                aria-label="보내기"
                disabled={!canSend}
              >
                <ArrowUp className="size-4.5" />
              </Button>
            )}
          </div>
        </div>
      </form>
      <p
        className={
          storageWarning
            ? "mx-auto mt-2 flex max-w-3xl items-center justify-center gap-1.5 text-center text-[11px] text-destructive"
            : "mx-auto mt-2 flex max-w-3xl items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground"
        }
        role={storageWarning ? "status" : undefined}
      >
        <ShieldAlert className="size-3 shrink-0" aria-hidden />
        {storageWarning ??
          "공용 PC에서는 민감한 내용을 입력하지 마세요. 대화는 계정(익명 세션)에 저장됩니다."}
      </p>
    </div>
  );
}
