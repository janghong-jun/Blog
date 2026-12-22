import { PostCard } from "@/components/blog/PostCard";
import { fetchPublishedPosts, fetchSetupIssue } from "@/features/posts/queries";
import { siteConfig } from "@/lib/env";
import { isSupabaseConfigured } from "@/lib/env";
import { EmptyState } from "@/components/ui/EmptyState";
import { PublicVisitorCounter } from "@/components/blog/PublicVisitorCounter";
import styles from "./page.module.scss";

export default async function HomePage() {
  const [posts, setupIssue] = await Promise.all([
    fetchPublishedPosts({ limit: 50 }),
    fetchSetupIssue(),
  ]);

  return (
    <div className={styles.home}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          {siteConfig.name}
          <span className="visually-hidden"> 글 목록</span>
        </h1>
        {setupIssue ? (
          <p className={styles.notice} role="status">
            {setupIssue}
          </p>
        ) : !isSupabaseConfigured() ? (
          <p className={styles.notice} role="status">
            Supabase 환경 변수가 설정되지 않았습니다. README를 확인해 주세요.
          </p>
        ) : null}
      </header>

      {posts.length === 0 ? (
        <EmptyState message="아직 공개된 글이 없습니다." icon="file" />
      ) : (
        <ul className={styles.list} aria-label="글 목록">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </ul>
      )}

      {posts.length > 0 ? (
        <p className={styles.count} role="status">
          전체 글 {posts.length}개
        </p>
      ) : null}
      <PublicVisitorCounter />
    </div>
  );
}