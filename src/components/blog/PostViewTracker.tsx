"use client";

import { useEffect } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface PostViewTrackerProps {
  postId: string;
}

export function PostViewTracker({ postId }: PostViewTrackerProps) {
  useEffect(() => {
    const key = `viewed-${postId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const client = getSupabaseBrowserClient();
    if (!client) return;
    void client.rpc("increment_post_view", { p_post_id: postId });
  }, [postId]);

  return null;
}