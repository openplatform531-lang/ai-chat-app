export type McpTransport = "stdio" | "streamable-http";

type ServerBase = {
  id: string;
  name: string;
};

export type StdioServerConfig = ServerBase & {
  transport: "stdio";
  command: string;
  args: string[];
  env: Record<string, string>;
};

export type HttpServerConfig = ServerBase & {
  transport: "streamable-http";
  url: string;
  headers: Record<string, string>;
};

export type McpServerConfig = StdioServerConfig | HttpServerConfig;

export type JsonSchema = {
  type?: string | string[];
  title?: string;
  description?: string;
  enum?: unknown[];
  default?: unknown;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
};

export type McpTool = {
  name: string;
  title?: string;
  description?: string;
  inputSchema: JsonSchema;
};

export type McpResource = {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type McpResourceTemplate = {
  uriTemplate: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type McpPromptArgument = {
  name: string;
  description?: string;
  required?: boolean;
};

export type McpPrompt = {
  name: string;
  description?: string;
  arguments?: McpPromptArgument[];
};

export type ServerInfo = {
  name: string;
  version: string;
  protocolVersion: string;
  instructions?: string;
};

export type ServerCapabilities = {
  tools: McpTool[];
  resources: McpResource[];
  resourceTemplates: McpResourceTemplate[];
  prompts: McpPrompt[];
};

export type ConnectionState =
  | { status: "disconnected" }
  | { status: "connecting" }
  | { status: "connected"; info: ServerInfo; capabilities: ServerCapabilities }
  | { status: "error"; message: string; detail?: string };

export type RunState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "success"; result: unknown; durationMs: number; isError?: boolean }
  | { status: "error"; message: string; detail?: string };
