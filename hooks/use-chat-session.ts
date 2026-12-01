"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  deleteSession,
  getChatsServerSnapshot,
  getChatsSnapshot,
  getSession,
  selectSession,
  startNewSession,
  subscribeChats,
  updateSession,
} from "@/lib/chat/chat-store";
import { ChatStreamError, isAbortError } from "@/lib/chat/errors";
import { toRequestTurns } from "@/lib/chat/history";
import { readChatStream } from "@/lib/chat/read-stream";
import { DEFAULT_TITLE, titleFromText } from "@/lib/chat/session-storage";
import type { ChatError, ChatMessage } from "@/lib/chat/types";
import { getChatMcpServers } from "@/lib/mcp/connection-store";

export function useChatSession(defaultModelName: string) {
  const snapshot = useSyncExternalStore(
    subscribeChats,
    getChatsSnapshot,
    getChatsServerSnapshot,
  );
  const [modelName, setModelName] = useState(defaultModelName);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const requestRef = useRef(0);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const cancelStream = useCallback(() => {
    requestRef.current += 1;
    abortRef.current?.abort();
    busyRef.current = false;
  }, []);

  const patchMessage = useCallback(
    (
      sessionId: string,
      messageId: string,
      patch: (message: ChatMessage) => ChatMessage,
    ) => {
      updateSession(sessionId, (session) => {
        let changed = false;
        const messages = session.messages.map((message) => {
          if (message.id !== messageId) return message;
          changed = true;
          return patch(message);
        });
        if (!changed) return session;
        return { ...session, updatedAt: new Date().toISOString(), messages };
      });
    },
    [],
  );

  const runStream = useCallback(
    async (sessionId: string, history: ChatMessage[]) => {
      const assistant = createMessage("assistant", "", "streaming");
      updateSession(sessionId, (session) => ({
        ...session,
        title:
          session.title === DEFAULT_TITLE
            ? titleFromText(history.find((m) => m.role === "user")?.content ?? "")
            : session.title,
        updatedAt: new Date().toISOString(),
        messages: [...history, assistant],
      }));

      requestRef.current += 1;
      const requestId = requestRef.current;
      busyRef.current = true;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const patch = (recipe: (message: ChatMessage) => ChatMessage) =>
        patchMessage(sessionId, assistant.id, recipe);

      try {
        await readChatStream(toRequestTurns(history), getChatMcpServers(), controller.signal, {
          onModel: setModelName,
          onDelta: (text) => patch((message) => ({ ...message, content: message.content + text })),
          onToolCall: (call) =>
            patch((message) => ({ ...message, toolCalls: [...(message.toolCalls ?? []), call] })),
          onToolResult: (id, output, isError, images) =>
            patch((message) => ({
              ...message,
              toolCalls: message.toolCalls?.map((call) =>
                call.id === id
                  ? {
                      ...call,
                      output,
                      images,
                      status: isError ? "error" : "success",
                    }
                  : call,
              ),
            })),
        });
        patch((message) => ({
          ...message,
          status: "complete",
          error: undefined,
        }));
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) {
          patch((message) => ({
            ...stopRunningTools(message),
            status: "cancelled",
          }));
          return;
        }
        const chatError = asChatError(error);
        patch((message) => ({
          ...stopRunningTools(message),
          status: "error",
          error: chatError,
        }));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        if (requestRef.current === requestId) busyRef.current = false;
      }
    },
    [patchMessage],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busyRef.current) return;
      const { active } = getChatsSnapshot();
      if (active.messages.some((message) => message.status === "streaming")) {
        return;
      }
      const user = createMessage("user", trimmed, "complete");
      await runStream(active.id, [...active.messages, user]);
    },
    [runStream],
  );

  const retry = useCallback(async () => {
    if (busyRef.current) return;
    const { active } = getChatsSnapshot();
    const last = active.messages[active.messages.length - 1];
    if (!last || last.role !== "assistant" || last.status !== "error") return;
    await runStream(active.id, active.messages.slice(0, -1));
  }, [runStream]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const newChat = useCallback(() => {
    cancelStream();
    startNewSession();
  }, [cancelStream]);

  const openChat = useCallback(
    (id: string) => {
      if (id === getChatsSnapshot().active.id) return;
      cancelStream();
      selectSession(id);
    },
    [cancelStream],
  );

  const removeChat = useCallback(
    (id: string) => {
      const session = getSession(id);
      if (session?.messages.some((message) => message.status === "streaming")) {
        cancelStream();
      }
      deleteSession(id);
    },
    [cancelStream],
  );

  return {
    ready: snapshot.ready,
    session: snapshot.active,
    sessions: snapshot.sessions,
    modelName,
    streaming: snapshot.active.messages.some(
      (message) => message.status === "streaming",
    ),
    storageWarning: snapshot.storageWarning,
    sendMessage,
    retry,
    stop,
    newChat,
    openChat,
    removeChat,
  };
}

function createMessage(
  role: ChatMessage["role"],
  content: string,
  status: ChatMessage["status"],
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
    status,
  };
}

function stopRunningTools(message: ChatMessage): ChatMessage {
  if (!message.toolCalls?.some((call) => call.status === "running")) return message;
  return {
    ...message,
    toolCalls: message.toolCalls.map((call) =>
      call.status === "running" ? { ...call, status: "error", output: "실행이 중단되었습니다." } : call,
    ),
  };
}

function asChatError(error: unknown): ChatError {
  if (error instanceof ChatStreamError) return error.toJSON();
  return {
    code: "unavailable",
    message: "응답을 받지 못했습니다. 다시 시도해 주세요.",
    retryable: true,
  };
}
