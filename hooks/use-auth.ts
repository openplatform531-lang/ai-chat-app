"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import {
  getEmailUser,
  isEmailUser,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  type SignUpResult,
} from "@/lib/supabase/auth";
import { resetSupabaseBootstrap } from "@/lib/supabase/bootstrap";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthState = {
  ready: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<SignUpResult>;
  logout: () => Promise<void>;
};

export function useAuth(): AuthState {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();

    void getEmailUser().then((next) => {
      if (!active) return;
      setUser(next);
      setReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = isEmailUser(session?.user) ? session.user : null;
      setUser(next);
      setReady(true);
      if (!next) resetSupabaseBootstrap();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithPassword(email, password);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    return signUpWithPassword(email, password);
  }, []);

  const logout = useCallback(async () => {
    resetSupabaseBootstrap();
    await signOut();
    // 모듈 스코프 스토어를 비우기 위해 전체 새로고침
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- hard reload clears client stores
    window.location.href = `${window.location.origin}/`;
  }, []);

  return { ready, user, signIn, signUp, logout };
}
