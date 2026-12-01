"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { BrandMark } from "@/components/chat/brand-mark";
import { exchangeAuthCode } from "@/lib/supabase/auth";
import { resetSupabaseBootstrap } from "@/lib/supabase/bootstrap";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function finish() {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        if (!code) {
          throw new Error("로그인 코드가 없습니다. 이메일의 링크를 다시 열어 주세요.");
        }
        await exchangeAuthCode(code);
        resetSupabaseBootstrap();
        if (!cancelled) router.replace("/");
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "로그인에 실패했습니다.";
        if (!cancelled) setError(message);
      }
    }

    void finish();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (error) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <BrandMark />
        <p className="max-w-sm text-sm text-destructive" role="alert">
          {error}
        </p>
        <Link href="/" className="text-sm text-muted-foreground underline">
          로그인 화면으로
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-dvh items-center justify-center bg-background" role="status">
      <BrandMark className="animate-pulse" />
      <span className="sr-only">로그인 처리 중</span>
    </div>
  );
}
