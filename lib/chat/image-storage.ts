import type { ChatMessage, ChatSession, StoredChats, ToolCallImage } from "@/lib/chat/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const BUCKET = "chat-images";

/** data URL / blob URL 이미지를 Storage에 올리고 공개 URL로 바꾼다. */
export async function materializeChatImages(
  chats: StoredChats,
  userId: string,
): Promise<StoredChats> {
  const sessions: ChatSession[] = [];
  for (const session of chats.sessions) {
    const messages: ChatMessage[] = [];
    for (const message of session.messages) {
      messages.push(await materializeMessageImages(message, userId, session.id));
    }
    sessions.push({ ...session, messages });
  }
  return { ...chats, sessions };
}

async function materializeMessageImages(
  message: ChatMessage,
  userId: string,
  roomId: string,
): Promise<ChatMessage> {
  if (!message.toolCalls?.length) return message;

  let changed = false;
  const toolCalls = [];
  for (const call of message.toolCalls) {
    if (!call.images?.length) {
      toolCalls.push(call);
      continue;
    }
    const images: ToolCallImage[] = [];
    for (const image of call.images) {
      const next = await ensureStoredImage(image, userId, roomId, message.id);
      if (next.src !== image.src) changed = true;
      images.push(next);
    }
    toolCalls.push({ ...call, images });
  }

  return changed ? { ...message, toolCalls } : message;
}

async function ensureStoredImage(
  image: ToolCallImage,
  userId: string,
  roomId: string,
  messageId: string,
): Promise<ToolCallImage> {
  if (!needsUpload(image.src)) return image;

  const parsed = await readImageBytes(image.src, image.mimeType);
  if (!parsed) return image;

  const ext = extensionForMime(parsed.mimeType);
  const path = `${userId}/${roomId}/${messageId}/${crypto.randomUUID()}.${ext}`;
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, parsed.bytes, {
    contentType: parsed.mimeType,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return {
    ...image,
    src: data.publicUrl,
    mimeType: parsed.mimeType,
  };
}

function needsUpload(src: string) {
  return src.startsWith("data:image/") || src.startsWith("blob:");
}

async function readImageBytes(
  src: string,
  fallbackMime?: string,
): Promise<{ mimeType: string; bytes: Uint8Array } | null> {
  if (src.startsWith("data:")) {
    const match = /^data:([^;,]+);base64,([\s\S]+)$/i.exec(src);
    if (!match) return null;
    const mimeType = match[1] || fallbackMime || "image/png";
    const binary = atob(match[2].replace(/\s+/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return { mimeType, bytes };
  }

  if (src.startsWith("blob:")) {
    const response = await fetch(src);
    if (!response.ok) return null;
    const buffer = new Uint8Array(await response.arrayBuffer());
    const mimeType =
      response.headers.get("content-type") || fallbackMime || "image/png";
    return { mimeType, bytes: buffer };
  }

  return null;
}

function extensionForMime(mimeType: string) {
  switch (mimeType) {
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/gif":
      return "gif";
    case "image/webp":
      return "webp";
    case "image/svg+xml":
      return "svg";
    default:
      return "png";
  }
}
