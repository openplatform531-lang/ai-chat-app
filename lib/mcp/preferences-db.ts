import { bootstrapSupabaseUser } from "@/lib/supabase/bootstrap";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Preferences = {
  toolsEnabled: boolean;
  connectedServerIds: string[];
};

const LOCAL_CONNECTED_KEY = "ai-chat-app:mcp-connected-ids";
const LOCAL_TOOLS_KEY = "ai-chat-app:mcp-tools-enabled";

export async function loadPreferencesFromDb(): Promise<Preferences> {
  const userId = await bootstrapSupabaseUser();
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("user_settings")
    .select("tools_enabled, connected_server_ids")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return { toolsEnabled: true, connectedServerIds: [] };
  }

  return {
    toolsEnabled: data.tools_enabled !== false,
    connectedServerIds: Array.isArray(data.connected_server_ids)
      ? data.connected_server_ids.filter((id): id is string => typeof id === "string")
      : [],
  };
}

export async function saveToolsEnabled(enabled: boolean): Promise<boolean> {
  try {
    const userId = await bootstrapSupabaseUser();
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from("user_settings").upsert(
      { user_id: userId, tools_enabled: enabled },
      { onConflict: "user_id" },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function saveConnectedServerIds(ids: string[]): Promise<boolean> {
  try {
    const userId = await bootstrapSupabaseUser();
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from("user_settings").upsert(
      { user_id: userId, connected_server_ids: ids },
      { onConflict: "user_id" },
    );
    return !error;
  } catch {
    return false;
  }
}

/** DB 비어 있고 로컬에만 있으면 import 후 로컬 키 삭제. */
export async function migrateLocalPreferencesIfNeeded(): Promise<Preferences> {
  const remote = await loadPreferencesFromDb();
  const hasRemote =
    remote.connectedServerIds.length > 0 || remote.toolsEnabled === false;

  const local = readLocalPreferences();
  const hasLocal =
    local.connectedServerIds.length > 0 || local.toolsEnabled === false;

  if (!hasRemote && hasLocal) {
    await Promise.all([
      saveToolsEnabled(local.toolsEnabled),
      saveConnectedServerIds(local.connectedServerIds),
    ]);
    clearLocalPreferenceKeys();
    return local;
  }

  clearLocalPreferenceKeys();
  return remote;
}

function readLocalPreferences(): Preferences {
  if (typeof window === "undefined") {
    return { toolsEnabled: true, connectedServerIds: [] };
  }

  let toolsEnabled = true;
  let connectedServerIds: string[] = [];

  try {
    const toolsRaw = localStorage.getItem(LOCAL_TOOLS_KEY);
    if (toolsRaw === "0") toolsEnabled = false;
    if (toolsRaw === "1") toolsEnabled = true;
  } catch {
    toolsEnabled = true;
  }

  try {
    const raw = localStorage.getItem(LOCAL_CONNECTED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        connectedServerIds = parsed.filter((id): id is string => typeof id === "string");
      }
    }
  } catch {
    connectedServerIds = [];
  }

  return { toolsEnabled, connectedServerIds };
}

function clearLocalPreferenceKeys() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LOCAL_CONNECTED_KEY);
    localStorage.removeItem(LOCAL_TOOLS_KEY);
  } catch {
    // ignore
  }
}
