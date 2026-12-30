"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import styles from "./AdminGuard.module.scss";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { loading, session, isAdmin, configured } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/admin/login/");
    } else if (!isAdmin) {
      router.replace("/admin/login/?error=not_admin");
    }
  }, [loading, session, isAdmin, router]);

  if (!configured) {
    return (
      <p className={styles.message}>
        Supabase가 설정되지 않았습니다. 환경 변수를 확인하세요.
      </p>
    );
  }

  if (loading || !session || !isAdmin) {
    return <p className={styles.message}>인증 확인 중…</p>;
  }

  return <>{children}</>;
}
