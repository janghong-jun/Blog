import { siteConfig } from "@/lib/env";
import { absoluteUrl, withBasePath } from "@/lib/paths";
import styles from "./SiteFooter.module.scss";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer} role="contentinfo">
      <div className={styles.inner}>
        <p className={styles.copy}>
          © {year} {siteConfig.name}
        </p>
        <nav aria-label="푸터 링크">
          <ul>
            <li>
              <a href={withBasePath("/feed.xml")}>RSS</a>
            </li>
            <li>
              <a href={absoluteUrl("/")} rel="me">
                홈
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}