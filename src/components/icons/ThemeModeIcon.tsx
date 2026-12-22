import type { Theme } from "@/components/layout/ThemeProvider";
import { IconMoon, IconSun } from "@/components/icons/Icon";

/** 현재가 어두우면 해(라이트로), 밝으면 달(다크로) */
export function ThemeModeIcon({
  theme,
  size = 18,
  className,
  inheritColor,
}: {
  theme: Theme;
  size?: number;
  className?: string;
  inheritColor?: boolean;
}) {
  return theme === "dark" ? (
    <IconSun size={size} className={className} inheritColor={inheritColor} />
  ) : (
    <IconMoon size={size} className={className} inheritColor={inheritColor} />
  );
}