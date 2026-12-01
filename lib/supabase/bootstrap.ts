import { requireEmailUser } from "@/lib/supabase/auth";

let bootPromise: Promise<string> | null = null;

/** 확인된 이메일 세션의 user id. 없으면 AuthRequiredError. */
export function bootstrapSupabaseUser(): Promise<string> {
  bootPromise ??= requireEmailUser().then((user) => user.id);
  return bootPromise;
}

export function resetSupabaseBootstrap() {
  bootPromise = null;
}
