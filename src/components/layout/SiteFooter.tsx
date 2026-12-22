import { siteConfig } from "@/lib/env";
import styles from "./SiteFooter.module.scss";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer} role="contentinfo">
      <div className={styles.inner}>
        <p className={styles.copy}>
          © {year} {siteConfig.name}
        </p>
      </div>
    </footer>
  );
}
