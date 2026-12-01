"use client";

import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";

import { BrandMark } from "@/components/chat/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SignUpResult } from "@/lib/supabase/auth";

type AuthMode = "login" | "signup";

type AuthGateProps = {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<SignUpResult>;
};

export function AuthGate({ onSignIn, onSignUp }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (mode === "login") {
        await onSignIn(email, password);
        return;
      }
      const result = await onSignUp(email, password);
      if (result.status === "confirm_email") {
        setConfirmEmail(result.email);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "인증에 실패했습니다.");
    } finally {
      setPending(false);
    }
  }

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setConfirmEmail(null);
  }

  return (
    <div className="flex h-dvh flex-col items-center justify-center bg-background px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklch,var(--brand)_14%,transparent),transparent)]"
      />
      <div className="relative w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandMark />
          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight">
              {mode === "login" ? "로그인" : "회원가입"}
            </h1>
            <p className="text-sm text-muted-foreground">
              이메일과 비밀번호로 {mode === "login" ? "로그인" : "가입"}합니다. 가입 후 메일
              확인이 필요합니다.
            </p>
          </div>
        </div>

        {confirmEmail ? (
          <div
            className="rounded-xl border border-border bg-muted/40 px-4 py-5 text-center"
            role="status"
          >
            <Mail className="mx-auto mb-2 size-5 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">이메일을 확인해 주세요</p>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{confirmEmail}</span>
              으로 확인 메일을 보냈습니다. 링크를 연 뒤 로그인해 주세요.
            </p>
            <Button
              type="button"
              variant="ghost"
              className="mt-3"
              onClick={() => {
                setConfirmEmail(null);
                switchMode("login");
              }}
            >
              로그인으로
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="auth-email">이메일</Label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                disabled={pending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="auth-password">비밀번호</Label>
              <Input
                id="auth-password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="6자 이상"
                disabled={pending}
              />
            </div>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button
              type="submit"
              className="w-full"
              disabled={pending || !email.trim() || password.length < 6}
            >
              {pending
                ? "처리 중…"
                : mode === "login"
                  ? "로그인"
                  : "회원가입"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {mode === "login" ? (
                <>
                  계정이 없나요?{" "}
                  <button
                    type="button"
                    className="underline underline-offset-2"
                    onClick={() => switchMode("signup")}
                  >
                    회원가입
                  </button>
                </>
              ) : (
                <>
                  이미 계정이 있나요?{" "}
                  <button
                    type="button"
                    className="underline underline-offset-2"
                    onClick={() => switchMode("login")}
                  >
                    로그인
                  </button>
                </>
              )}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
