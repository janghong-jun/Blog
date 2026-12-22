"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import admin from "@/components/admin/admin.module.scss";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { VisitorChart } from "@/components/admin/VisitorChart";

interface DailyStat {
  day: string;
  visits: number;
  unique_visitors: number;
}

interface VisitorStats {
  total_visitors: number;
  total_visits: number;
  today_visitors: number;
  today_visits: number;
  recent: DailyStat[];
}

const emptyStats: VisitorStats = {
  total_visitors: 0,
  total_visits: 0,
  today_visitors: 0,
  today_visits: 0,
  recent: [],
};

export default function AnalyticsPage() {
  return (
    <AdminGuard>
      <Analytics />
    </AdminGuard>
  );
}

function Analytics() {
  const [stats, setStats] = useState<VisitorStats>(emptyStats);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    (async () => {
      const { data, error: rpcError } = await client.rpc("get_site_visitor_stats");
      if (rpcError) {
        setError(rpcError.message);
        return;
      }
      if (data && typeof data === "object") {
        const value = data as Partial<VisitorStats>;
        setStats({
          total_visitors: Number(value.total_visitors ?? 0),
          total_visits: Number(value.total_visits ?? 0),
          today_visitors: Number(value.today_visitors ?? 0),
          today_visits: Number(value.today_visits ?? 0),
          recent: Array.isArray(value.recent) ? value.recent : [],
        });
      }
    })();
  }, []);

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>방문자 통계</h1>
          <p className={admin.lead}>블로그 방문 현황을 확인합니다.</p>
        </div>
      </header>

      {error ? <p className={admin.alert}>{error}</p> : null}

      <section className={`${admin.card} ${admin.cardGrid}`}>
        <div>
          <p className={admin.stat}>{stats.today_visitors}</p>
          <p className={admin.statLabel}>오늘 방문자 수</p>
        </div>
        <div>
          <p className={admin.stat}>{stats.today_visits}</p>
          <p className={admin.statLabel}>오늘 접속 횟수</p>
        </div>
        <div>
          <p className={admin.stat}>{stats.total_visitors}</p>
          <p className={admin.statLabel}>누적 방문자 수</p>
        </div>
        <div>
          <p className={admin.stat}>{stats.total_visits}</p>
          <p className={admin.statLabel}>누적 접속 횟수</p>
        </div>
      </section>

      {stats.recent.length > 0 ? <VisitorChart rows={stats.recent} /> : null}

      <section className={admin.tableWrap}>
        <table className={admin.table}>
          <thead>
            <tr>
              <th>날짜</th>
              <th>방문자 수</th>
              <th>접속 횟수</th>
            </tr>
          </thead>
          <tbody>
            {stats.recent.map((row) => (
              <tr key={row.day}>
                <td>{row.day}</td>
                <td>{row.unique_visitors}</td>
                <td>{row.visits}</td>
              </tr>
            ))}
            {stats.recent.length === 0 ? (
              <tr>
                <td colSpan={3} className={admin.tableEmpty}>
                  방문 기록이 없습니다.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
