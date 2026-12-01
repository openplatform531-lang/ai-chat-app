"use client";

import { useState } from "react";
import { Check, CircleAlert, Copy, RotateCcw } from "lucide-react";

import { BrandMark } from "@/components/chat/brand-mark";
import { MarkdownText } from "@/components/chat/markdown";
import { ToolCallCard } from "@/components/chat/tool-call-card";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/lib/chat/types";

type MessageItemProps = {
  message: ChatMessage;
  onRetry?: () => void;
};

export function MessageItem({ message, onRetry }: MessageItemProps) {
  if (message.role === "user") {
    return (
      <article aria-label="내 메시지" className="flex justify-end">
        <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-primary px-4 py-2.5 text-[15px] leading-7 whitespace-pre-wrap break-words text-primary-foreground">
          {message.content}
        </div>
      </article>
    );
  }

  return (
    <article aria-label="AI 메시지" className="group flex gap-3">
      <BrandMark className="mt-0.5 size-7 rounded-lg [&_svg]:size-3.5" />
      <div className="min-w-0 flex-1 pt-0.5">
        {message.toolCalls?.length ? (
          <div className="mb-3 flex flex-col gap-2">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              도구 호출 {message.toolCalls.length}
            </p>
            <ul aria-label="MCP 도구 호출" className="flex flex-col gap-2">
              {message.toolCalls.map((call) => (
                <li key={call.id}>
                  <ToolCallCard call={call} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {message.content ? (
          <div className="flex flex-col gap-1.5">
            {message.toolCalls?.length ? (
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                최종 응답
              </p>
            ) : null}
            <MarkdownText>{message.content}</MarkdownText>
          </div>
        ) : null}
        <AssistantState message={message} onRetry={onRetry} />
      </div>
    </article>
  );
}

function AssistantState({ message, onRetry }: MessageItemProps) {
  if (message.status === "streaming") {
    return (
      <div className="flex h-7 items-center gap-1" role="status" aria-label="답변 작성 중">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="size-1.5 animate-bounce rounded-full bg-brand/70"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    );
  }

  if (message.status === "error") {
    return (
      <div className="mt-1 flex flex-wrap items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">{message.error?.message ?? "답변을 만들지 못했습니다."}</span>
        {onRetry && message.error?.retryable !== false ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw data-icon="inline-start" />
            다시 시도
          </Button>
        ) : null}
      </div>
    );
  }

  if (message.status === "cancelled") {
    return <p className="mt-1 text-xs text-muted-foreground">생성을 중지했습니다.</p>;
  }

  if (!message.content) {
    if (message.toolCalls?.length) return null;
    return <p className="text-sm text-muted-foreground">응답 내용이 없습니다.</p>;
  }

  return <CopyButton text={message.content} />;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="mt-1 flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-sm:opacity-100">
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="text-muted-foreground"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
        {copied ? "복사됨" : "복사"}
      </Button>
    </div>
  );
}
