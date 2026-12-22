"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import styles from "./PublicVisitorCounter.module.scss";

interface VisitorStats {
  total_visitors?: number;
  today_visitors?: number;
}

function visitorKey() {
  const storageKey = "devlog_visitor_key";
  const stored = window.localStorage.getItem(storageKey);
  if (stored) return stored;
  const created =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  window.localStorage.setItem(storageKey, created);
  return created;
}

export function PublicVisitorCounter() {
  const [stats, setStats] = useState<VisitorStats | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    (async () => {
      const { data } = await client.rpc("record_site_visit", {
        p_visitor_key: visitorKey(),
      });
      if (data && typeof data === "object") setStats(data as VisitorStats);
    })();
  }, []);

  if (!stats) return null;

  return (
    <p className={styles.counter} aria-label="방문자 통계">
      오늘 방문자 수 <strong>{stats.today_visitors ?? 0}</strong>명 · 누적
      방문자 수 <strong>{stats.total_visitors ?? 0}</strong>명
    </p>
  );
}
