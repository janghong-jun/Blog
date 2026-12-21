import Link from "next/link";
import { PostCard } from "@/components/blog/PostCard";
import { fetchFeaturedPosts, fetchPublishedPosts, fetchSetupIssue } from "@/features/posts/queries";
import { fetchCategories } from "@/features/categories/queries";
import { siteConfig } from "@/lib/env";
import { isSupabaseConfigured } from "@/lib/env";
import { RecentComments } from "@/components/comments/RecentComments";
import styles from "./page.module.scss";

export default async function HomePage() {
  const [latest, categories, featuredRows, setupIssue] = await Promise.all([
    fetchPublishedPosts({ limit: 6 }),
    fetchCategories(),
    fetchFeaturedPosts(3),
    fetchSetupIssue(),
  ]);

  const featured = featuredRows.length > 0 ? featuredRows : latest.slice(0, 3);
  const featuredIds = new Set(featured.map((post) => post.id));
  const rest = latest.filter((post) => !featuredIds.has(post.id));

  return (
    <div className={styles.home}>
      <section className={styles.hero} aria-labelledby="intro-heading">
        <p className={styles.kicker}>Editorial · Tech</p>
        <h1 id="intro-heading">{siteConfig.name}</h1>
        <p className={styles.lead}>{siteConfig.description}</p>
        <div className={styles.actions}>
          <Link className={styles.primaryCta} href="/posts/">
            글 모아보기
          </Link>
          <Link className={styles.secondaryCta} href="/search/">
            검색
          </Link>
        </div>
        {setupIssue ? (
          <p className={styles.notice} role="status">
            {setupIssue}
          </p>
        ) : !isSupabaseConfigured() ? (
          <p className={styles.notice} role="status">
            Supabase 환경 변수가 설정되지 않았습니다. README의 연동 가이드를
            확인해 주세요.
          </p>
        ) : null}
      </section>

      {featured.length > 0 ? (
        <section aria-labelledby="featured-heading">
          <h2 id="featured-heading" className={styles.sectionTitle}>
            주요 글
          </h2>
          <div className={styles.list}>
            {featured.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="categories-heading">
        <h2 id="categories-heading" className={styles.sectionTitle}>
          카테고리
        </h2>
        <ul className={styles.categories}>
          {categories.map((cat) => (
            <li key={cat.id}>
              <Link href={`/categories/${cat.slug}/`}>{cat.name}</Link>
            </li>
          ))}
        </ul>
      </section>

      {rest.length > 0 ? (
        <section aria-labelledby="latest-heading">
          <h2 id="latest-heading" className={styles.sectionTitle}>
            최신 글
          </h2>
          <div className={styles.list}>
            {rest.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <RecentComments />
    </div>
  );
}