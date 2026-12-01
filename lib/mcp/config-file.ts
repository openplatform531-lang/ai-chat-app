import type { McpServerConfig } from "@/lib/mcp/types";

export type ImportResult = {
  servers: McpServerConfig[];
  skipped: { name: string; reason: string }[];
};

export class ConfigFileError extends Error {}

export const CONFIG_FILE_NAME = "mcp.json";

export const CONFIG_FILE_EXAMPLE = `{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "."]
    },
    "remote-api": {
      "url": "https://example.com/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}`;

export function parseConfigFile(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ConfigFileError("JSON 형식이 올바르지 않습니다.");
  }

  if (!isRecord(data)) throw new ConfigFileError("최상위 값은 객체여야 합니다.");
  const entries = data.mcpServers ?? data.servers;
  if (!isRecord(entries)) {
    throw new ConfigFileError("\"mcpServers\" 객체를 찾을 수 없습니다.");
  }

  const result: ImportResult = { servers: [], skipped: [] };
  for (const [name, raw] of Object.entries(entries)) {
    if (!isRecord(raw)) {
      result.skipped.push({ name, reason: "서버 설정이 객체가 아닙니다." });
      continue;
    }
    const type = typeof raw.type === "string" ? raw.type : undefined;

    if (typeof raw.command === "string" && raw.command.trim()) {
      result.servers.push({
        id: crypto.randomUUID(),
        name,
        transport: "stdio",
        command: raw.command,
        args: toStringArray(raw.args),
        env: toStringRecord(raw.env),
      });
    } else if (typeof raw.url === "string" && raw.url.trim()) {
      if (type === "sse") {
        result.skipped.push({ name, reason: "SSE 트랜스포트는 지원하지 않습니다." });
        continue;
      }
      result.servers.push({
        id: crypto.randomUUID(),
        name,
        transport: "streamable-http",
        url: raw.url,
        headers: toStringRecord(raw.headers),
      });
    } else {
      result.skipped.push({ name, reason: "command 또는 url이 없습니다." });
    }
  }

  if (result.servers.length === 0 && result.skipped.length === 0) {
    throw new ConfigFileError("가져올 서버가 없습니다.");
  }
  return result;
}

export function serializeConfigFile(servers: McpServerConfig[]): string {
  const mcpServers: Record<string, unknown> = {};
  for (const server of servers) {
    mcpServers[server.name] =
      server.transport === "stdio"
        ? {
            command: server.command,
            ...(server.args.length > 0 && { args: server.args }),
            ...(Object.keys(server.env).length > 0 && { env: server.env }),
          }
        : {
            type: "streamable-http",
            url: server.url,
            ...(Object.keys(server.headers).length > 0 && { headers: server.headers }),
          };
  }
  return `${JSON.stringify({ mcpServers }, null, 2)}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function toStringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, String(item)]));
}
