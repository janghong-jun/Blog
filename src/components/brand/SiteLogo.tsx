import styles from "./SiteLogo.module.scss";

interface SiteLogoProps {
  size?: number;
  className?: string;
}

export function SiteLogo({ size = 28, className }: SiteLogoProps) {
  return (
    <svg
      className={className ? `${styles.mark} ${className}` : styles.mark}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
    >
      <rect className={styles.bg} width="32" height="32" rx="8" />
      <path
        className={styles.glyph}
        d="M9 8.5h9.2c2.8 0 4.8 1.9 4.8 4.6 0 2.8-2 4.7-4.8 4.7H13.2V23.5H9V8.5Zm4.2 3.1v3.1h4.6c1.1 0 1.8-.6 1.8-1.55S18.9 11.6 17.8 11.6h-4.6Z"
      />
      <rect className={styles.bar} x="9" y="24.2" width="14" height="1.6" rx="0.8" />
    </svg>
  );
}
