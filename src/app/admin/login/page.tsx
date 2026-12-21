"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import styles from "./page.module.scss";

function LoginForm() {
  const { signIn, resetPassword, configured, isAdmin, session, loading } = useAdminAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "not_admin" ? "관리자 권한이 없습니다." : null,
  );
  const [resetMode, setResetMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (!loading && session && isAdmin) {
    router.replace("/admin/dashboard/");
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
      <h1>관리자 로그인</h1>
      {!configured ? (
        <p role="status">Supabase 환경 변수를 설정해 주세요.</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <label>
            이메일
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {resetMode ? null : (
            <label>
              비밀번호
              <input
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
          {notice ? <p role="status">{notice}</p> : null}
          <button type="submit">{resetMode ? "재설정 메일 보내기" : "로그인"}</button>
          <button type="button" onClick={() => setResetMode((value) => !value)}>
            {resetMode ? "로그인으로" : "비밀번호 재설정"}
          </button>
        </form>
      )}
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