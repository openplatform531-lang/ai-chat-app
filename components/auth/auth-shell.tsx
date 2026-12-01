"use client";

import type { User } from "@supabase/supabase-js";
import type { ReactNode } from "react";

import { AuthGate } from "@/components/auth/auth-gate";
import { BrandMark } from "@/components/chat/brand-mark";
import { useAuth } from "@/hooks/use-auth";

type AuthShellProps = {
  children: (auth: { user: User; logout: () => Promise<void> }) => ReactNode;
};

/** 이메일 로그인 후에만 children을 렌더한다. */
export function AuthShell({ children }: AuthShellProps) {
  const auth = useAuth();

  if (!auth.ready) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background" role="status">
        <BrandMark className="animate-pulse" />
        <span className="sr-only">인증 확인 중</span>
      </div>
    );
  }

  if (!auth.user) {
    return <AuthGate onSignIn={auth.signIn} onSignUp={auth.signUp} />;
  }

  return <>{children({ user: auth.user, logout: auth.logout })}</>;
}
