"use client";

import { type RefObject, useEffect } from "react";
import { getFocusableElements, handleFocusTrap } from "@/lib/a11y/focus-trap";

interface UseModalDialogOptions {
  open: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  skipReturnFocusRef?: RefObject<boolean>;
}

export function useModalDialog({
  open,
  onClose,
  containerRef,
  returnFocusRef,
  initialFocusRef,
  skipReturnFocusRef,
}: UseModalDialogOptions) {
  useEffect(() => {
    if (!open) return;

    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const returnFocusEl = returnFocusRef?.current ?? null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusInitial = () => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
        return;
      }
      const focusable = getFocusableElements(container);
      (focusable[0] ?? container).focus();
    };

    const raf = requestAnimationFrame(focusInitial);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      handleFocusTrap(event, container);
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (skipReturnFocusRef?.current) {
        skipReturnFocusRef.current = false;
        return;
      }
      const returnTarget = returnFocusEl ?? previouslyFocused;
      returnTarget?.focus?.();
    };
  }, [open, onClose, containerRef, returnFocusRef, initialFocusRef, skipReturnFocusRef]);
}