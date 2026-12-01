import { isChatError } from "@/lib/chat/errors";
import type {
  ChatMessage,
  ChatMessageStatus,
  ChatSession,
  StoredChats,
  ToolCallRecord,
} from "@/lib/chat/types";

const STORAGE_KEY = "ai-chat-app:sessions";
const LEGACY_KEY = "ai-chat-app:session";
export const MAX_SESSIONS = 20;
const MAX_STORED_MESSAGES = 80;
const MAX_TITLE_LENGTH = 40;
export const DEFAULT_TITLE = "새 채팅";

const STATUSES = new Set<ChatMessageStatus>([
  "complete",
  "streaming",
  "error",
  "cancelled",
]);

export function loadChats(): StoredChats | null {
  if (!canUseStorage()) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const chats = parseChats(JSON.parse(raw) as unknown);
      if (chats) return chats;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const session = parseSession(JSON.parse(legacy) as unknown);
      if (session) return { version: 2, activeId: session.id, sessions: [session] };
    }
  } catch {
    return null;
  }
  return null;
}

export function pruneChats(chats: StoredChats): StoredChats {
  const sorted = [...chats.sessions].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const active = sorted.find((session) => session.id === chats.activeId);
  const others = sorted.filter(
    (session) => session.id !== chats.activeId && session.messages.length > 0,
  );
  const slots = active && active.messages.length > 0 ? MAX_SESSIONS - 1 : MAX_SESSIONS;
  const kept = others.slice(0, slots);
  if (active) kept.push(active);

  return {
    version: 2,
    activeId: active ? active.id : (kept[0]?.id ?? chats.activeId),
    sessions: kept
      .map(trimMessages)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  };
}

export function createEmptySession(): ChatSession {
  return {
    id: crypto.randomUUID(),
    title: DEFAULT_TITLE,
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

export function titleFromText(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (!line) return DEFAULT_TITLE;
  return line.length > MAX_TITLE_LENGTH
    ? `${line.slice(0, MAX_TITLE_LENGTH).trimEnd()}…`
    : line;
}

function trimMessages(session: ChatSession): ChatSession {
  if (session.messages.length <= MAX_STORED_MESSAGES) return session;
  return { ...session, messages: session.messages.slice(-MAX_STORED_MESSAGES) };
}

export function parseChats(value: unknown): StoredChats | null {
  if (!isRecord(value) || value.version !== 2) return null;
  if (typeof value.activeId !== "string" || !Array.isArray(value.sessions)) {
    return null;
  }
  const sessions: ChatSession[] = [];
  for (const item of value.sessions) {
    const session = parseSession(item);
    if (session) sessions.push(session);
  }
  return { version: 2, activeId: value.activeId, sessions };
}

function parseSession(value: unknown): ChatSession | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || typeof value.updatedAt !== "string") {
    return null;
  }
  if (!Array.isArray(value.messages)) return null;

  const messages: ChatMessage[] = [];
  for (const item of value.messages.slice(-MAX_STORED_MESSAGES)) {
    const message = parseMessage(item);
    if (!message) return null;
    messages.push(message);
  }

  const firstUser = messages.find((message) => message.role === "user");
  const title =
    typeof value.title === "string" && value.title.trim()
      ? value.title
      : titleFromText(firstUser?.content ?? "");

  return { id: value.id, title, updatedAt: value.updatedAt, messages };
}

function parseMessage(value: unknown): ChatMessage | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || typeof value.createdAt !== "string") {
    return null;
  }
  if (value.role !== "user" && value.role !== "assistant") return null;
  if (typeof value.content !== "string") return null;

  const stored = STATUSES.has(value.status as ChatMessageStatus)
    ? (value.status as ChatMessageStatus)
    : "complete";
  const error = isChatError(value.error) ? value.error : undefined;
  let status = stored;
  if (stored === "streaming") status = "cancelled";
  if (stored === "error" && !error) status = "complete";

  const toolCalls = Array.isArray(value.toolCalls)
    ? value.toolCalls.flatMap((item) => {
        const call = parseToolCall(item);
        return call ? [call] : [];
      })
    : [];

  return {
    id: value.id,
    role: value.role,
    content: value.content,
    createdAt: value.createdAt,
    status,
    error,
    ...(toolCalls.length > 0 && { toolCalls }),
  };
}

function parseToolCall(value: unknown): ToolCallRecord | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || typeof value.name !== "string") return null;
  const status = value.status === "success" || value.status === "error" ? value.status : "error";
  return {
    id: value.id,
    server: typeof value.server === "string" ? value.server : "",
    name: value.name,
    args: isRecord(value.args) ? value.args : {},
    status,
    output:
      typeof value.output === "string"
        ? value.output
        : status === "error"
          ? "실행이 중단되었습니다."
          : undefined,
    images: parseImages(value.images),
  };
}

function parseImages(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const images = value.flatMap((item) => {
    if (!isRecord(item) || typeof item.src !== "string" || !item.src) return [];
    return [
      {
        src: item.src,
        mimeType: typeof item.mimeType === "string" ? item.mimeType : undefined,
        alt: typeof item.alt === "string" ? item.alt : undefined,
      },
    ];
  });
  return images.length > 0 ? images : undefined;
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
