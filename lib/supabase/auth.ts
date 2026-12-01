import { getSupabaseBrowserClient } from "@/lib/supabase/client";

let ensurePromise: Promise<string> | null = null;

/** 브라우저에서 익명 세션을 보장하고 user id를 반환한다. */
export function ensureAnonUserId(): Promise<string> {
  ensurePromise ??= ensureAnonUserIdOnce();
  return ensurePromise;
}

async function ensureAnonUserIdOnce(): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  const { data: existing, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (existing.session?.user?.id) return existing.session.user.id;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    const disabled =
      error.code === "anonymous_provider_disabled" ||
      /anonymous sign-ins are disabled/i.test(error.message);
    if (disabled) {
      throw new Error(
        "Supabase Anonymous Sign-Ins가 비활성화되어 있습니다. Dashboard → Authentication → Providers에서 활성화하세요.",
      );
    }
    throw error;
  }
  const userId = data.user?.id;
  if (!userId) throw new Error("Anonymous sign-in did not return a user.");
  return userId;
}
