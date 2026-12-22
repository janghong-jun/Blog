"use client";

import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { SearchPanel } from "@/components/blog/SearchPanel";
import { useModalDialog } from "@/lib/a11y/use-modal-dialog";
import { IconClose } from "@/components/icons/Icon";
import styles from "./SearchDialog.module.scss";

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
  dialogId?: string;
}

export function SearchDialog({ open, onClose, returnFocusRef, dialogId }: SearchDialogProps) {
  const titleId = useId();
  const hintId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const initialFocusRef = useRef<HTMLInputElement>(null);
  const skipReturnFocusRef = useRef(false);

  useModalDialog({
    open,
    onClose,
    containerRef: dialogRef,
    returnFocusRef,
    initialFocusRef,
    skipReturnFocusRef,
  });

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        id={dialogId}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            검색
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="검색 닫기">
            <IconClose size={18} inheritColor />
          </button>
        </header>
        <SearchPanel
          inputRef={initialFocusRef}
          onResultNavigate={() => {
            skipReturnFocusRef.current = true;
            onClose();
          }}
          compactEmpty
        />
        <p id={hintId} className={styles.hint}>
          <kbd>Esc</kbd> 로 닫기 · <kbd>Ctrl</kbd>+<kbd>K</kbd> 로 다시 열기
        </p>
      </div>
    </div>,
    document.body,
  );
}