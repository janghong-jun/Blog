"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";

export interface AdminAuthState {
  loading: boolean;
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
}

export function useAdminAuth(): AdminAuthState {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const configured = isSupabaseConfigured();

  const refreshAdmin = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setIsAdmin(false);
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) {
      setIsAdmin(false);
      return;
    }
    const { data } = await client
      .from("profiles")
      .select("is_admin")
      .eq("id", userId)
      .maybeSingle();
    setIsAdmin(Boolean(data?.is_admin));
  }, []);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }

    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      refreshAdmin(data.session?.user?.id).finally(() => setLoading(false));
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      refreshAdmin(next?.user?.id);
    });

    return () => sub.subscription.unsubscribe();
  }, [refreshAdmin]);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = getSupabaseBrowserClient();
    if (!client) return { error: "Supabase가 설정되지 않았습니다." };
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    await refreshAdmin((await client.auth.getUser()).data.user?.id);
    return {};
  }, [refreshAdmin]);

  const signOut = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (client) await client.auth.signOut();
    setIsAdmin(false);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const client = getSupabaseBrowserClient();
    if (!client) return { error: "Supabase가 설정되지 않았습니다." };
    const redirectTo = `${window.location.origin}${window.location.pathname.replace(/\/admin.*/, "")}/admin/login/`;
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) return { error: error.message };
    return {};
  }, []);

  return {
    loading,
    session,
    user: session?.user ?? null,
    isAdmin,
    configured,
    signIn,
    signOut,
    resetPassword,
  };
}