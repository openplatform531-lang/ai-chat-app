import {
  applySessionSecrets,
  clearLocalServerMeta,
  loadServersFromLocal,
  persistSessionSecrets,
  stripSecrets,
} from "@/lib/mcp/server-storage";
import { serverConfigSchema } from "@/lib/mcp/schema";
import type { McpServerConfig } from "@/lib/mcp/types";
import { bootstrapSupabaseUser } from "@/lib/supabase/bootstrap";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type McpServerRow = {
  id: string;
  name: string;
  transport: string;
  config: unknown;
};

export async function loadServersFromDb(): Promise<McpServerConfig[]> {
  const userId = await bootstrapSupabaseUser();
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("mcp_servers")
    .select("id, name, transport, config")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw error;

  return (data as McpServerRow[] | null ?? []).flatMap((row) => {
    const parsed = serverConfigSchema.safeParse(rowToConfig(row));
    if (!parsed.success) return [];
    return [applySessionSecrets(parsed.data)];
  });
}

export async function saveServersToDb(servers: McpServerConfig[]): Promise<boolean> {
  try {
    persistSessionSecrets(servers);
    const userId = await bootstrapSupabaseUser();
    const supabase = getSupabaseBrowserClient();
    const cleaned = servers.map(stripSecrets);
    const keepIds = cleaned.map((server) => server.id);

    const rows = cleaned.map((server) => ({
      id: server.id,
      user_id: userId,
      name: server.name,
      transport: server.transport,
      config: configFromServer(server),
      updated_at: new Date().toISOString(),
    }));

    if (rows.length > 0) {
      const { error: upsertError } = await supabase
        .from("mcp_servers")
        .upsert(rows, { onConflict: "id" });
      if (upsertError) throw upsertError;
    }

    const { data: existing, error: listError } = await supabase
      .from("mcp_servers")
      .select("id")
      .eq("user_id", userId);
    if (listError) throw listError;

    const keep = new Set(keepIds);
    const toDelete = (existing ?? [])
      .map((row) => row.id as string)
      .filter((id) => !keep.has(id));

    if (toDelete.length > 0) {
      const { error: deleteError } = await supabase
        .from("mcp_servers")
        .delete()
        .eq("user_id", userId)
        .in("id", toDelete);
      if (deleteError) throw deleteError;
    }

    return true;
  } catch {
    return false;
  }
}

export async function migrateLocalServersIfNeeded(): Promise<void> {
  const remote = await loadServersFromDb();
  if (remote.length > 0) {
    clearLocalServerMeta();
    return;
  }

  const local = loadServersFromLocal();
  if (local.length === 0) {
    clearLocalServerMeta();
    return;
  }

  const saved = await saveServersToDb(local);
  if (saved) clearLocalServerMeta();
}

function configFromServer(server: McpServerConfig) {
  if (server.transport === "stdio") {
    return { command: server.command, args: server.args, env: server.env };
  }
  return { url: server.url, headers: server.headers };
}

function rowToConfig(row: McpServerRow): unknown {
  if (!row.config || typeof row.config !== "object" || Array.isArray(row.config)) {
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    transport: row.transport,
    ...row.config,
  };
}
