"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SiteLogo } from "@/components/brand/SiteLogo";
import { SearchDialog } from "@/components/blog/SearchDialog";
import { IconAdmin, IconSearch } from "@/components/icons/Icon";
import { ThemeModeIcon } from "@/components/icons/ThemeModeIcon";
import { siteConfig } from "@/lib/env";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import styles from "./SiteHeader.module.scss";

const nav = [
  { href: "/posts/", label: "글" },
  { href: "/categories/", label: "카테고리" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBtnRef = useRef<HTMLButtonElement>(null);
  const searchDialogId = useId();
  const { loading: authLoading, isAdmin } = useAdminAuth();

  const normalizedPath = pathname?.replace(
    new RegExp(`^${siteConfig.basePath}`),
    "",
  ) || "/";

  const homeActive = normalizedPath === "/" || normalizedPath === "";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header className={styles.header}>
        <div className={styles.inner}>
          <Link
            href="/"
            className={homeActive ? `${styles.logo} ${styles.active}` : styles.logo}
            aria-current={homeActive ? "page" : undefined}
          >
            <SiteLogo className={styles.logoMark} />
            <span className="visually-hidden">홈으로 </span>
            {siteConfig.name}
          </Link>
          <nav className={styles.nav} aria-label="주요 메뉴">
            <ul>
              {nav.map((item) => {
                const active = normalizedPath.startsWith(item.href);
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
          <div className={styles.tools}>
            <button
              ref={searchBtnRef}
              type="button"
              className={styles.searchBtn}
              onClick={() => setSearchOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-controls={searchOpen ? searchDialogId : undefined}
            >
              <IconSearch size={18} inheritColor />
              <span className="visually-hidden">(Ctrl+K)</span>
            </button>
            <button
              type="button"
              className={styles.themeToggle}
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
            >
              <ThemeModeIcon theme={theme} size={18} inheritColor />
            </button>
            {!authLoading && isAdmin ? (
              <Link
                href="/admin/dashboard/"
                className={styles.toolLink}
                aria-label="관리자 화면"
                title="관리자 화면"
              >
                <IconAdmin size={18} inheritColor />
              </Link>
            ) : null}
          </div>
        </div>
      </header>
      <SearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        returnFocusRef={searchBtnRef}
        dialogId={searchDialogId}
      />
    </>
  );
}