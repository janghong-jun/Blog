import { HomePostsClient } from "@/components/blog/HomePostsClient";
import { siteConfig } from "@/lib/env";
import { isSupabaseConfigured } from "@/lib/env";
import styles from "./page.module.scss";

export default function HomePage() {
  return (
    <div className={styles.home}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          {siteConfig.name}
          <span className="visually-hidden"> 글 목록</span>
        </h1>
        {!isSupabaseConfigured() ? (
          <p className={styles.notice} role="status">
            Supabase 환경 변수가 설정되지 않았습니다. README를 확인해 주세요.
          </p>
        ) : null}
      </header>
      <HomePostsClient />
    </div>
  );
}
