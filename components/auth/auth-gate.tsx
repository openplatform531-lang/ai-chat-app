"use client";

import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";

import { BrandMark } from "@/components/chat/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthGateProps = {
  onSubmit: (email: string) => Promise<void>;
};

export function AuthGate({ onSubmit }: AuthGateProps) {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await onSubmit(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "메일을 보내지 못했습니다.");
    } finally {
      setPending(false);
    }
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
            <h1 className="text-lg font-semibold tracking-tight">이메일로 로그인</h1>
            <p className="text-sm text-muted-foreground">
              매직링크를 보내 드립니다. 메일 확인 후에만 채팅을 사용할 수 있습니다.
            </p>
          </div>
        </div>

        {sent ? (
          <div
            className="rounded-xl border border-border bg-muted/40 px-4 py-5 text-center"
            role="status"
          >
            <Mail className="mx-auto mb-2 size-5 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">메일을 확인해 주세요</p>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{email.trim()}</span>
              으로 로그인 링크를 보냈습니다. 링크를 열면 이 앱으로 돌아옵니다.
            </p>
            <Button
              type="button"
              variant="ghost"
              className="mt-3"
              onClick={() => {
                setSent(false);
                setError(null);
              }}
            >
              다른 이메일 사용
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
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={pending || !email.trim()}>
              {pending ? "보내는 중…" : "매직링크 받기"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
