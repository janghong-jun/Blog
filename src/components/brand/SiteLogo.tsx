interface SiteLogoProps {
  size?: number;
  className?: string;
}

export function SiteLogo({ size = 28, className }: SiteLogoProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
    >
      <rect
        x="3.5"
        y="3.5"
        width="25"
        height="25"
        rx="7"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M11 9.2h5.1c3.7 0 6.2 2.4 6.2 6.8s-2.5 6.8-6.2 6.8H11V9.2Zm3.1 2.6v8.4h1.9c2 0 3.2-1.5 3.2-4.2s-1.2-4.2-3.2-4.2h-1.9Z"
        fill="currentColor"
      />
    </svg>
  );
}