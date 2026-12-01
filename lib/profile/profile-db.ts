import { bootstrapSupabaseUser } from "@/lib/supabase/bootstrap";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type UserProfile = {
  userId: string;
  email: string | null;
  displayName: string | null;
  createdAt: string | null;
  roomCount: number;
};

export async function loadUserProfile(): Promise<UserProfile> {
  const userId = await bootstrapSupabaseUser();
  const supabase = getSupabaseBrowserClient();

  const [profileResult, roomsResult, userResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("user_id, email, display_name, created_at")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("chat_rooms")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase.auth.getUser(),
  ]);

  if (profileResult.error) throw profileResult.error;
  if (roomsResult.error) throw roomsResult.error;

  const authEmail = userResult.data.user?.email ?? null;
  const row = profileResult.data;

  if (!row) {
    const { error } = await supabase.from("profiles").upsert(
      { user_id: userId, email: authEmail },
      { onConflict: "user_id" },
    );
    if (error) throw error;
    return {
      userId,
      email: authEmail,
      displayName: null,
      createdAt: null,
      roomCount: roomsResult.count ?? 0,
    };
  }

  return {
    userId: row.user_id,
    email: row.email ?? authEmail,
    displayName: row.display_name,
    createdAt: row.created_at,
    roomCount: roomsResult.count ?? 0,
  };
}

export async function updateDisplayName(displayName: string): Promise<void> {
  const userId = await bootstrapSupabaseUser();
  const supabase = getSupabaseBrowserClient();
  const trimmed = displayName.trim();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: trimmed || null })
    .eq("user_id", userId);
  if (error) throw error;
}
