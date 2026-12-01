import "server-only";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

import type { McpServerConfig } from "@/lib/mcp/types";

const IDLE_TIMEOUT_MS = 10 * 60_000;
const CONNECT_TIMEOUT_MS = 45_000;
const STDERR_LIMIT = 4_000;

export type Session = {
  client: Client;
  transport: Transport;
  fingerprint: string;
  protocolVersion: string | null;
  closed: boolean;
  lastUsed: number;
  stderr: () => string;
};

export class SessionError extends Error {
  readonly stderr: string;

  constructor(cause: unknown, stderr: string) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = "SessionError";
    this.stderr = stderr;
  }
}

export class StdioDisabledError extends Error {}

type PoolState = {
  sessions: Map<string, Promise<Session>>;
  sweeper?: ReturnType<typeof setInterval>;
};

const globalPool = globalThis as typeof globalThis & { __mcpPool?: PoolState };
const pool: PoolState = (globalPool.__mcpPool ??= { sessions: new Map() });

export async function getSession(
  server: McpServerConfig,
  options: { fresh?: boolean; signal?: AbortSignal } = {},
): Promise<Session> {
  const fingerprint = fingerprintOf(server);
  const pending = pool.sessions.get(server.id);

  if (pending && !options.fresh) {
    const session = await pending.catch(() => null);
    if (session && !session.closed && session.fingerprint === fingerprint) {
      session.lastUsed = Date.now();
      return session;
    }
  }

  if (pending) await closeSession(server.id);
  const opening = openSession(server, fingerprint, options.signal);
  pool.sessions.set(server.id, opening);
  opening.catch(() => {
    if (pool.sessions.get(server.id) === opening) pool.sessions.delete(server.id);
  });
  ensureSweeper();
  return opening;
}

export async function closeSession(serverId: string) {
  const pending = pool.sessions.get(serverId);
  if (!pending) return;
  pool.sessions.delete(serverId);
  const session = await pending.catch(() => null);
  if (session) await shutdown(session);
}

export function stdioAllowed() {
  if (process.env.VERCEL) return false;
  return process.env.NODE_ENV === "development" || process.env.MCP_ALLOW_STDIO === "true";
}

async function openSession(
  server: McpServerConfig,
  fingerprint: string,
  signal?: AbortSignal,
): Promise<Session> {
  if (server.transport === "stdio" && !stdioAllowed()) throw new StdioDisabledError();

  let stderr = "";
  const transport = createTransport(server, (chunk) => {
    stderr = (stderr + chunk).slice(-STDERR_LIMIT);
  });
  const client = new Client({ name: "ai-chat-app-inspector", version: "0.1.0" });

  const session: Session = {
    client,
    transport,
    fingerprint,
    protocolVersion: null,
    closed: false,
    lastUsed: Date.now(),
    stderr: () => stderr.trim(),
  };

  const forwardVersion = transport.setProtocolVersion?.bind(transport);
  transport.setProtocolVersion = (version) => {
    session.protocolVersion = version;
    forwardVersion?.(version);
  };

  client.onclose = () => {
    session.closed = true;
  };

  try {
    await client.connect(transport, { signal, timeout: CONNECT_TIMEOUT_MS });
    return session;
  } catch (error) {
    await client.close().catch(() => undefined);
    throw new SessionError(error, session.stderr());
  }
}

function createTransport(server: McpServerConfig, onStderr: (chunk: string) => void): Transport {
  if (server.transport === "stdio") {
    const transport = new StdioClientTransport({
      command: server.command,
      args: server.args,
      env: { ...getDefaultEnvironment(), ...server.env },
      stderr: "pipe",
    });
    transport.stderr?.on("data", (chunk: Buffer) => onStderr(chunk.toString()));
    return transport;
  }
  return new StreamableHTTPClientTransport(new URL(server.url), {
    requestInit: {
      headers: Object.fromEntries(Object.entries(server.headers).filter(([, value]) => value)),
    },
  });
}

async function shutdown(session: Session) {
  session.closed = true;
  if (session.transport instanceof StreamableHTTPClientTransport) {
    await session.transport.terminateSession().catch(() => undefined);
  }
  await session.client.close().catch(() => undefined);
}

function ensureSweeper() {
  if (pool.sweeper) return;
  pool.sweeper = setInterval(() => {
    const cutoff = Date.now() - IDLE_TIMEOUT_MS;
    for (const [id, pending] of pool.sessions) {
      void pending
        .then((session) => {
          if (session.closed || session.lastUsed < cutoff) return closeSession(id);
        })
        .catch(() => undefined);
    }
  }, 60_000);
  pool.sweeper.unref?.();
}

function fingerprintOf(server: McpServerConfig) {
  return JSON.stringify(
    server.transport === "stdio"
      ? [server.transport, server.command, server.args, server.env]
      : [server.transport, server.url, server.headers],
  );
}
