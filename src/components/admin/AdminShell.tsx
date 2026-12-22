"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import { SiteLogo } from "@/components/brand/SiteLogo";
import { IconArrowLeft } from "@/components/icons/Icon";
import styles from "./AdminShell.module.scss";

const links = [
  { href: "/admin/dashboard/", label: "대시보드" },
  { href: "/admin/posts/", label: "글" },
  { href: "/admin/comments/", label: "댓글" },
  { href: "/admin/categories/", label: "카테고리" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { signOut } = useAdminAuth();

  return (
    <div className={styles.shell} data-admin-layout>
      <aside className={styles.aside} aria-label="관리자 메뉴">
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
          <button type="button" className={styles.logout} onClick={() => signOut()}>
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