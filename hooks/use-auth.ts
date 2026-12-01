"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import {
  getEmailUser,
  isEmailUser,
  signInWithMagicLink,
  signOut,
} from "@/lib/supabase/auth";
import { resetSupabaseBootstrap } from "@/lib/supabase/bootstrap";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthState = {
  ready: boolean;
  user: User | null;
  sendMagicLink: (email: string) => Promise<void>;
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

  const sendMagicLink = useCallback(async (email: string) => {
    await signInWithMagicLink(email);
  }, []);

  const logout = useCallback(async () => {
    resetSupabaseBootstrap();
    await signOut();
    // 모듈 스코프 스토어를 비우기 위해 전체 새로고침
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- hard reload clears client stores
    window.location.href = `${window.location.origin}/`;
  }, []);

  return { ready, user, sendMagicLink, logout };
}
