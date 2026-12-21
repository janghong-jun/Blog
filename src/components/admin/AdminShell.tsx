"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import styles from "./AdminShell.module.scss";

const links = [
  { href: "/admin/dashboard/", label: "대시보드" },
  { href: "/admin/posts/", label: "글" },
  { href: "/admin/comments/", label: "댓글" },
  { href: "/admin/categories/", label: "카테고리" },
  { href: "/admin/tags/", label: "태그" },
  { href: "/admin/media/", label: "미디어" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { signOut } = useAdminAuth();

  return (
    <div className={styles.shell}>
      <aside className={styles.aside} aria-label="관리자 메뉴">
        <p className={styles.brand}>CMS</p>
        <nav>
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
        <button type="button" className={styles.logout} onClick={() => signOut()}>
          로그아웃
        </button>
        <Link href="/" className={styles.back}>
          블로그로
        </Link>
      </aside>
      <main className={styles.content}>{children}</main>
    </div>
  );
}