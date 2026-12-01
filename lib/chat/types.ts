export type ChatRole = "user" | "assistant";

export type ChatMessageStatus =
  | "complete"
  | "streaming"
  | "error"
  | "cancelled";

export type ChatErrorCode =
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "server_error"
  | "bad_request"
  | "unavailable";

export type ChatError = {
  code: ChatErrorCode;
  message: string;
  retryable: boolean;
};

export type ChatTurn = {
  role: ChatRole;
  content: string;
};

export type ToolCallStatus = "running" | "success" | "error";

export type ToolCallImage = {
  src: string;
  mimeType?: string;
  alt?: string;
};

export type ToolCallRecord = {
  id: string;
  server: string;
  name: string;
  args: Record<string, unknown>;
  status: ToolCallStatus;
  output?: string;
  images?: ToolCallImage[];
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  status: ChatMessageStatus;
  error?: ChatError;
  toolCalls?: ToolCallRecord[];
};

export type ChatSession = {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export type StoredChats = {
  version: 2;
  activeId: string;
  sessions: ChatSession[];
};
