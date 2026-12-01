import type { User } from "@supabase/supabase-js";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export class AuthRequiredError extends Error {
  constructor(message = "이메일 로그인이 필요합니다.") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export type SignUpResult =
  | { status: "signed_in"; user: User }
  | { status: "confirm_email"; email: string };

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

function authRedirectTo() {
  return `${window.location.origin}/auth/callback`;
}

export async function signUpWithPassword(
  email: string,
  password: string,
): Promise<SignUpResult> {
  const trimmed = email.trim();
  if (!trimmed) throw new Error("이메일을 입력해 주세요.");
  if (password.length < 6) throw new Error("비밀번호는 6자 이상이어야 합니다.");

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signUp({
    email: trimmed,
    password,
    options: { emailRedirectTo: authRedirectTo() },
  });
  if (error) throw error;

  if (isEmailUser(data.user) && data.session) {
    return { status: "signed_in", user: data.user };
  }
  return { status: "confirm_email", email: trimmed };
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<User> {
  const trimmed = email.trim();
  if (!trimmed) throw new Error("이메일을 입력해 주세요.");
  if (!password) throw new Error("비밀번호를 입력해 주세요.");

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: trimmed,
    password,
  });
  if (error) throw error;
  if (!isEmailUser(data.user)) {
    throw new AuthRequiredError("이메일 확인이 완료된 계정으로 로그인해 주세요.");
  }
  return data.user;
}

export async function updatePassword(password: string): Promise<void> {
  if (password.length < 6) throw new Error("비밀번호는 6자 이상이어야 합니다.");
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.updateUser({ password });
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
