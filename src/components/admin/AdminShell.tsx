"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import { SiteLogo } from "@/components/brand/SiteLogo";
import { IconArrowLeft, IconLogout } from "@/components/icons/Icon";
import { ThemeModeIcon } from "@/components/icons/ThemeModeIcon";
import { useTheme } from "@/components/layout/ThemeProvider";
import { withBasePath } from "@/lib/paths";
import styles from "./AdminShell.module.scss";

const links = [
  { href: "/admin/dashboard/", label: "대시보드" },
  { href: "/admin/analytics/", label: "방문자 통계" },
  { href: "/admin/posts/", label: "글" },
  { href: "/admin/comments/", label: "댓글" },
  { href: "/admin/categories/", label: "카테고리" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { signOut } = useAdminAuth();

  async function handleLogout() {
    await signOut();
    window.location.replace(withBasePath("/"));
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.aside}>
        <p className={styles.brand}>
          <SiteLogo size={22} />
          Dev Log
        </p>
        <nav className={styles.nav}>
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={pathname?.startsWith(link.href) ? "page" : undefined}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.asideFooter}>
          <button
            type="button"
            className={styles.themeToggle}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
          >
            <ThemeModeIcon theme={theme} size={16} inheritColor />
            {theme === "dark" ? "라이트 모드" : "다크 모드"}
          </button>
          <button type="button" className={styles.logout} onClick={() => void handleLogout()}>
            <IconLogout size={16} inheritColor />
            로그아웃
          </button>
          <Link href="/" className={styles.back}>
            <IconArrowLeft size={16} inheritColor />
            공개 블로그
          </Link>
        </div>
      </aside>
      <main className={styles.content}>{children}</main>
    </div>
  );
}