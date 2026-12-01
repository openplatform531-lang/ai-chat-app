import { ensureAnonUserId } from "@/lib/supabase/auth";

let bootPromise: Promise<string> | null = null;

/** 앱 데이터 스토어가 공유하는 익명 사용자 부트스트랩. */
export function bootstrapSupabaseUser(): Promise<string> {
  bootPromise ??= ensureAnonUserId();
  return bootPromise;
}
