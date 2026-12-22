import {
  IconFile,
  IconImage,
  IconInbox,
  IconMessage,
  IconSearch,
} from "@/components/icons/Icon";
import styles from "./EmptyState.module.scss";

export type EmptyStateIcon = "inbox" | "comment" | "search" | "file" | "image";

interface EmptyStateProps {
  message: string;
  icon?: EmptyStateIcon;
  compact?: boolean;
}

const ICONS = {
  inbox: IconInbox,
  comment: IconMessage,
  search: IconSearch,
  file: IconFile,
  image: IconImage,
} as const;

export function EmptyState({ message, icon = "inbox", compact = false }: EmptyStateProps) {
  const Glyph = ICONS[icon];

  return (
    <div
      className={compact ? `${styles.wrap} ${styles.compact}` : styles.wrap}
      role="status"
    >
      <Glyph size={compact ? 22 : 28} inheritColor />
      <p className={styles.message}>{message}</p>
    </div>
  );
}