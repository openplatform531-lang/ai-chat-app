"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, LogOut, UserRound } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { BrandMark } from "@/components/chat/brand-mark";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  loadUserProfile,
  updateDisplayName,
  type UserProfile,
} from "@/lib/profile/profile-db";
import { updatePassword } from "@/lib/supabase/auth";
import { cn } from "@/lib/utils";

export function MeScreen() {
  return (
    <AuthShell>
      {(auth) => <MeContent onLogout={auth.logout} />}
    </AuthShell>
  );
}

function MeContent({ onLogout }: { onLogout: () => Promise<void> }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [profilePending, setProfilePending] = useState(false);
  const [passwordPending, setPasswordPending] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadUserProfile()
      .then((next) => {
        if (!active) return;
        setProfile(next);
        setDisplayName(next.displayName ?? "");
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "프로필을 불러오지 못했습니다.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault();
    setProfileError(null);
    setProfileMessage(null);
    setProfilePending(true);
    try {
      await updateDisplayName(displayName);
      setProfile((prev) =>
        prev ? { ...prev, displayName: displayName.trim() || null } : prev,
      );
      setProfileMessage("표시 이름을 저장했습니다.");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "저장에 실패했습니다.");
    } finally {
      setProfilePending(false);
    }
  }

  async function handleChangePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);
    if (password !== passwordConfirm) {
      setPasswordError("비밀번호 확인이 일치하지 않습니다.");
      return;
    }
    setPasswordPending(true);
    try {
      await updatePassword(password);
      setPassword("");
      setPasswordConfirm("");
      setPasswordMessage("비밀번호를 변경했습니다.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "비밀번호 변경에 실패했습니다.");
    } finally {
      setPasswordPending(false);
    }
  }

  if (loadError) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <p className="text-sm text-destructive" role="alert">
          {loadError}
        </p>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          채팅으로
        </Link>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background" role="status">
        <BrandMark className="animate-pulse" />
        <span className="sr-only">마이페이지 불러오는 중</span>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklch,var(--brand)_14%,transparent),transparent)]"
      />
      <header className="sticky top-0 z-10 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-lg items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/"
              aria-label="채팅으로 돌아가기"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ArrowLeft />
            </Link>
            <h1 className="text-sm font-semibold tracking-tight">마이페이지</h1>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              void onLogout();
            }}
          >
            <LogOut data-icon="inline-start" />
            로그아웃
          </Button>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-lg space-y-8 px-4 py-8">
        <section className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-muted/50">
            <UserRound className="size-5 text-muted-foreground" aria-hidden />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="truncate text-base font-semibold">
              {profile.displayName?.trim() || profile.email || "사용자"}
            </p>
            <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
            <p className="text-xs text-muted-foreground">
              채팅방 {profile.roomCount}개
              {profile.createdAt
                ? ` · 가입 ${formatDate(profile.createdAt)}`
                : null}
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">프로필</h2>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="display-name">표시 이름</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="닉네임 (선택)"
                maxLength={40}
                disabled={profilePending}
              />
            </div>
            {profileError ? (
              <p className="text-sm text-destructive" role="alert">
                {profileError}
              </p>
            ) : null}
            {profileMessage ? (
              <p className="text-sm text-muted-foreground" role="status">
                {profileMessage}
              </p>
            ) : null}
            <Button type="submit" disabled={profilePending}>
              {profilePending ? "저장 중…" : "저장"}
            </Button>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">비밀번호 변경</h2>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="new-password">새 비밀번호</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="6자 이상"
                disabled={passwordPending}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password-confirm">새 비밀번호 확인</Label>
              <Input
                id="new-password-confirm"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                placeholder="다시 입력"
                disabled={passwordPending}
                required
              />
            </div>
            {passwordError ? (
              <p className="text-sm text-destructive" role="alert">
                {passwordError}
              </p>
            ) : null}
            {passwordMessage ? (
              <p className="text-sm text-muted-foreground" role="status">
                {passwordMessage}
              </p>
            ) : null}
            <Button
              type="submit"
              variant="secondary"
              disabled={passwordPending || password.length < 6}
            >
              {passwordPending ? "변경 중…" : "비밀번호 변경"}
            </Button>
          </form>
        </section>

        <p className={cn("text-center text-xs text-muted-foreground")}>
          계정 데이터는 로그인한 사용자별로 클라우드에 저장됩니다.
        </p>
      </main>
    </div>
  );
}

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
