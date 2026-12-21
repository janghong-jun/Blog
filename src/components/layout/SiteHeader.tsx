"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/lib/env";
import { useTheme } from "@/components/layout/ThemeProvider";
import styles from "./SiteHeader.module.scss";

const nav = [
  { href: "/", label: "홈" },
  { href: "/posts/", label: "글" },
  { href: "/categories/", label: "카테고리" },
  { href: "/search/", label: "검색" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  const normalizedPath = pathname?.replace(
    new RegExp(`^${siteConfig.basePath}`),
    "",
  ) || "/";

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          {siteConfig.name}
        </Link>
        <nav className={styles.nav} aria-label="주요 메뉴">
          <ul>
            {nav.map((item) => {
              const active =
                item.href === "/"
                  ? normalizedPath === "/" || normalizedPath === ""
                  : normalizedPath.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={active ? styles.active : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <Link href="/admin/login/" className={styles.adminLink}>
          관리자
        </Link>
        <button
          type="button"
          className={styles.themeToggle}
          onClick={() =>
            setTheme(
              theme === "dark" ? "light" : theme === "light" ? "system" : "dark",
            )
          }
          aria-label="테마 변경"
        >
          {theme === "dark" ? "라이트" : theme === "light" ? "시스템" : "다크"}
        </button>
      </div>
    </header>
  );
}