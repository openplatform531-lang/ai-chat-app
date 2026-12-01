import type { User } from "@supabase/supabase-js";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export class AuthRequiredError extends Error {
  constructor(message = "이메일 로그인이 필요합니다.") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export function isEmailUser(user: User | null | undefined): user is User {
  if (!user) return false;
  if (user.is_anonymous) return false;
  if (!user.email) return false;
  return true;
}

/** 현재 세션의 확인된 이메일 사용자를 반환한다. 없으면 null. */
export async function getEmailUser(): Promise<User | null> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return isEmailUser(data.user) ? data.user : null;
}

/** 이메일 사용자가 아니면 던진다. */
export async function requireEmailUser(): Promise<User> {
  const user = await getEmailUser();
  if (!user) throw new AuthRequiredError();
  return user;
}

export async function signInWithMagicLink(email: string): Promise<void> {
  const trimmed = email.trim();
  if (!trimmed) throw new Error("이메일을 입력해 주세요.");

  const supabase = getSupabaseBrowserClient();
  const redirectTo = `${window.location.origin}/auth/callback`;
  const { error } = await supabase.auth.signInWithOtp({
    email: trimmed,
    options: {
      emailRedirectTo: redirectTo,
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function exchangeAuthCode(code: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
}
