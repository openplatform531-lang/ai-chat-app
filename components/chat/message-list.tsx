"use client";

import { useEffect, useRef } from "react";

import { EmptyState } from "@/components/chat/empty-state";
import { MessageItem } from "@/components/chat/message-item";
import type { ChatMessage } from "@/lib/chat/types";

type MessageListProps = {
  messages: ChatMessage[];
  onPick: (prompt: string) => void;
  onRetry: () => void;
};

export function MessageList({ messages, onPick, onRetry }: MessageListProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const previousCountRef = useRef(0);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const grew = messages.length > previousCountRef.current;
    previousCountRef.current = messages.length;
    const distanceFromBottom =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (grew || distanceFromBottom < 160) {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: grew ? "smooth" : "auto" });
    }
  }, [messages]);

  const lastIndex = messages.length - 1;

  return (
    <div
      ref={scrollerRef}
      className="min-h-0 flex-1 overflow-y-auto"
      aria-busy={messages.some((message) => message.status === "streaming")}
    >
      {messages.length === 0 ? (
        <EmptyState onPick={onPick} />
      ) : (
        <ol className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
          {messages.map((message, index) => (
            <li key={message.id} className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
              <MessageItem
                message={message}
                onRetry={index === lastIndex ? onRetry : undefined}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
