import { z } from "zod";

import { serverConfigSchema } from "@/lib/mcp/schema";
import type { McpServerConfig } from "@/lib/mcp/types";

const STORAGE_KEY = "ai-chat-app:mcp-servers";
/** 탭이 열려 있는 동안만 비밀값을 유지해 새로고침 재연결을 가능하게 한다. DB·localStorage에는 넣지 않는다. */
const SECRETS_SESSION_KEY = "ai-chat-app:mcp-server-secrets";

type SecretBag = Record<string, Record<string, string>>;

/** localStorage에 남은 서버 메타(마이그레이션용). */
export function loadServersFromLocal(): McpServerConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = z.array(z.unknown()).safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return parsed.data.flatMap((item) => {
      const server = serverConfigSchema.safeParse(item);
      if (!server.success) return [];
      return [applySessionSecrets(server.data)];
    });
  } catch {
    return [];
  }
}

export function clearLocalServerMeta() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function missingSecretKeys(server: McpServerConfig): string[] {
  const values = server.transport === "stdio" ? server.env : server.headers;
  return Object.entries(values)
    .filter(([, value]) => value === "")
    .map(([key]) => key);
}

export function stripSecrets(server: McpServerConfig): McpServerConfig {
  return server.transport === "stdio"
    ? { ...server, env: blankValues(server.env) }
    : { ...server, headers: blankValues(server.headers) };
}

export function applySessionSecrets(server: McpServerConfig): McpServerConfig {
  const secrets = readSessionSecrets()[server.id];
  if (!secrets || Object.keys(secrets).length === 0) return server;
  if (server.transport === "stdio") {
    return { ...server, env: { ...server.env, ...pickNonEmpty(secrets) } };
  }
  return { ...server, headers: { ...server.headers, ...pickNonEmpty(secrets) } };
}

export function persistSessionSecrets(servers: McpServerConfig[]) {
  const bag: SecretBag = {};
  for (const server of servers) {
    const values = server.transport === "stdio" ? server.env : server.headers;
    const filled = pickNonEmpty(values);
    if (Object.keys(filled).length > 0) bag[server.id] = filled;
  }
  try {
    sessionStorage.setItem(SECRETS_SESSION_KEY, JSON.stringify(bag));
  } catch {
    // ignore quota errors
  }
}

function blankValues(record: Record<string, string>) {
  return Object.fromEntries(Object.keys(record).map((key) => [key, ""]));
}

function readSessionSecrets(): SecretBag {
  try {
    const raw = sessionStorage.getItem(SECRETS_SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const bag: SecretBag = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      bag[id] = pickNonEmpty(value as Record<string, unknown>);
    }
    return bag;
  } catch {
    return {};
  }
}

function pickNonEmpty(record: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).flatMap(([key, value]) =>
      typeof value === "string" && value !== "" ? [[key, value]] : [],
    ),
  );
}
