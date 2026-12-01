import { materializeChatImages } from "@/lib/chat/image-storage";
import {
  createEmptySession,
  loadChats,
  parseChats,
  pruneChats,
} from "@/lib/chat/session-storage";
import type { ChatMessage, ChatSession, StoredChats } from "@/lib/chat/types";
import { bootstrapSupabaseUser } from "@/lib/supabase/bootstrap";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type RoomRow = {
  id: string;
  title: string;
  updated_at: string;
};

type MessageRow = {
  id: string;
  room_id: string;
  role: string;
  content: string;
  status: string;
  error: unknown;
  tool_calls: unknown;
  created_at: string;
};

type SettingsRow = {
  active_session_id: string | null;
};

const LOCAL_KEYS = ["ai-chat-app:sessions", "ai-chat-app:session"] as const;

export async function loadChatsFromDb(): Promise<StoredChats | null> {
  const userId = await bootstrapSupabaseUser();
  const supabase = getSupabaseBrowserClient();

  const [roomsResult, messagesResult, settingsResult] = await Promise.all([
    supabase
      .from("chat_rooms")
      .select("id, title, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("chat_messages")
      .select("id, room_id, role, content, status, error, tool_calls, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("user_settings")
      .select("active_session_id")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (roomsResult.error) throw roomsResult.error;
  if (messagesResult.error) throw messagesResult.error;
  if (settingsResult.error) throw settingsResult.error;

  const rooms = (roomsResult.data as RoomRow[] | null) ?? [];
  if (rooms.length === 0) return null;

  const byRoom = new Map<string, MessageRow[]>();
  for (const row of (messagesResult.data as MessageRow[] | null) ?? []) {
    const list = byRoom.get(row.room_id) ?? [];
    list.push(row);
    byRoom.set(row.room_id, list);
  }

  const sessions = rooms.flatMap((room) => {
    const session = roomToSession(room, byRoom.get(room.id) ?? []);
    return session ? [session] : [];
  });
  if (sessions.length === 0) return null;

  const settings = settingsResult.data as SettingsRow | null;
  const activeId =
    settings?.active_session_id &&
    sessions.some((session) => session.id === settings.active_session_id)
      ? settings.active_session_id
      : sessions[0]!.id;

  return pruneChats({ version: 2, activeId, sessions });
}

export async function saveChatsToDb(chats: StoredChats): Promise<StoredChats | null> {
  try {
    const userId = await bootstrapSupabaseUser();
    const supabase = getSupabaseBrowserClient();
    const pruned = pruneChats(chats);
    const prepared = await materializeChatImages(pruned, userId);
    const keepRoomIds = prepared.sessions.map((session) => session.id);

    const roomRows = prepared.sessions.map((session) => ({
      id: session.id,
      user_id: userId,
      title: session.title,
      updated_at: session.updatedAt,
    }));

    if (roomRows.length > 0) {
      const { error } = await supabase.from("chat_rooms").upsert(roomRows, {
        onConflict: "id",
      });
      if (error) throw error;
    }

    const messageRows = prepared.sessions.flatMap((session) =>
      session.messages.map((message) => messageToRow(message, session.id, userId)),
    );

    if (messageRows.length > 0) {
      const { error } = await supabase.from("chat_messages").upsert(messageRows, {
        onConflict: "id",
      });
      if (error) throw error;
    }

    const { data: existingRooms, error: listRoomsError } = await supabase
      .from("chat_rooms")
      .select("id")
      .eq("user_id", userId);
    if (listRoomsError) throw listRoomsError;

    const keepRooms = new Set(keepRoomIds);
    const roomsToDelete = (existingRooms ?? [])
      .map((row) => row.id as string)
      .filter((id) => !keepRooms.has(id));

    if (roomsToDelete.length > 0) {
      const { error } = await supabase
        .from("chat_rooms")
        .delete()
        .eq("user_id", userId)
        .in("id", roomsToDelete);
      if (error) throw error;
    }

    for (const session of prepared.sessions) {
      const keepMessageIds = session.messages.map((message) => message.id);
      const { data: existingMessages, error: listMessagesError } = await supabase
        .from("chat_messages")
        .select("id")
        .eq("user_id", userId)
        .eq("room_id", session.id);
      if (listMessagesError) throw listMessagesError;

      const keep = new Set(keepMessageIds);
      const toDelete = (existingMessages ?? [])
        .map((row) => row.id as string)
        .filter((id) => !keep.has(id));

      if (toDelete.length > 0) {
        const { error } = await supabase
          .from("chat_messages")
          .delete()
          .eq("user_id", userId)
          .eq("room_id", session.id)
          .in("id", toDelete);
        if (error) throw error;
      }
    }

    const { error: settingsError } = await supabase.from("user_settings").upsert(
      {
        user_id: userId,
        active_session_id: prepared.activeId,
      },
      { onConflict: "user_id" },
    );
    if (settingsError) throw settingsError;

    return prepared;
  } catch {
    return null;
  }
}

/** DB가 비어 있고 localStorage에만 있으면 한 번 import한 뒤 로컬 키를 지운다. */
export async function migrateLocalChatsIfNeeded(): Promise<void> {
  const remote = await loadChatsFromDb();
  if (remote && remote.sessions.length > 0) {
    clearLocalChatKeys();
    return;
  }

  const local = loadChats();
  if (!local || local.sessions.length === 0) {
    clearLocalChatKeys();
    return;
  }

  const saved = await saveChatsToDb(local);
  if (saved) clearLocalChatKeys();
}

export function freshChats(): StoredChats {
  const session = createEmptySession();
  return { version: 2, activeId: session.id, sessions: [session] };
}

function roomToSession(room: RoomRow, rows: MessageRow[]): ChatSession | null {
  const messages = rows.map(rowToMessage);
  const parsed = parseChats({
    version: 2,
    activeId: room.id,
    sessions: [
      {
        id: room.id,
        title: room.title,
        updatedAt: room.updated_at,
        messages,
      },
    ],
  });
  return parsed?.sessions[0] ?? null;
}

function rowToMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    content: row.content,
    createdAt: row.created_at,
    status: row.status as ChatMessage["status"],
    error: row.error as ChatMessage["error"],
    ...(row.tool_calls ? { toolCalls: row.tool_calls as ChatMessage["toolCalls"] } : {}),
  };
}

function messageToRow(message: ChatMessage, roomId: string, userId: string) {
  return {
    id: message.id,
    room_id: roomId,
    user_id: userId,
    role: message.role,
    content: message.content,
    status: message.status,
    error: message.error ?? null,
    tool_calls: message.toolCalls ?? null,
    created_at: message.createdAt,
  };
}

function clearLocalChatKeys() {
  if (typeof window === "undefined") return;
  try {
    for (const key of LOCAL_KEYS) localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
