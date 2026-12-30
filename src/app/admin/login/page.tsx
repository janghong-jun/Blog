"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import { ThemeModeIcon } from "@/components/icons/ThemeModeIcon";
import { useTheme } from "@/components/layout/ThemeProvider";
import styles from "./page.module.scss";

function LoginForm() {
  const { signIn, resetPassword, configured, isAdmin, session, loading } = useAdminAuth();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "not_admin" ? "관리자 권한이 없습니다." : null,
  );
  const [resetMode, setResetMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session && isAdmin) {
      router.replace("/admin/dashboard/");
    }
  }, [loading, session, isAdmin, router]);

  const themeToggle = (
    <button
      type="button"
      className={styles.themeToggle}
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
    >
      <ThemeModeIcon theme={theme} size={18} inheritColor />
    </button>
  );

  if (loading || (session && isAdmin)) {
    return (
      <div className={styles.page}>
        {themeToggle}
        <p className={styles.sub} role="status">
          인증 확인 중…
        </p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (resetMode) {
      const res = await resetPassword(email);
      if (res.error) setError(res.error);
      else {
        setError(null);
        setNotice("비밀번호 재설정 메일을 보냈습니다. Supabase 메일 설정을 확인해 주세요.");
      }
      return;
    }
    const res = await signIn(email, password);
    if (res.error) setError(res.error);
    else router.push("/admin/dashboard/");
  }

  return (
    <div className={styles.page}>
      {themeToggle}
      <div className={styles.card}>
        <h1 className={styles.title}>관리자 로그인</h1>
        <p className={styles.sub}>게시·댓글·카테고리를 관리합니다.</p>
        {!configured ? (
          <p className={styles.notice} role="status">
            Supabase 환경 변수를 설정해 주세요.
          </p>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.label}>
              이메일
              <input
                className={styles.input}
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {resetMode ? null : (
              <label className={styles.label}>
                비밀번호
                <input
                  className={styles.input}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            )}
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className={styles.notice} role="status">
                {notice}
              </p>
            ) : null}
            <button className={styles.submit} type="submit">
              {resetMode ? "재설정 메일 보내기" : "로그인"}
            </button>
            <button
              className={styles.textBtn}
              type="button"
              onClick={() => setResetMode((value) => !value)}
            >
              {resetMode ? "로그인으로" : "비밀번호 재설정"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<p>로딩…</p>}>
      <LoginForm />
    </Suspense>
  );
}