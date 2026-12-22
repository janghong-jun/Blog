"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const ROUTE_TITLE_UPDATED_EVENT = "blog:route-title-updated";
const TITLE_WAIT_TIMEOUT_MS = 180;

export function notifyRouteTitleUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ROUTE_TITLE_UPDATED_EVENT));
}

function RouteFocusManagerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const routeKey = `${pathname}?${search}`;

  const targetRef = useRef<HTMLDivElement>(null);
  const prevRouteKeyRef = useRef<string | null>(null);
  const prevTitleRef = useRef<string>("");
  const lastAnnouncedTitleRef = useRef<string>("");
  const liveRafRef = useRef<number | null>(null);
  const [liveTitle, setLiveTitle] = useState("");

  const cancelLiveRaf = () => {
    if (liveRafRef.current !== null) {
      cancelAnimationFrame(liveRafRef.current);
      liveRafRef.current = null;
    }
  };

  useEffect(() => {
    const onTitleUpdated = () => {
      const title = document.title.trim();
      if (!title || title === lastAnnouncedTitleRef.current) return;

      prevTitleRef.current = title;
      lastAnnouncedTitleRef.current = title;

      const el = targetRef.current;
      if (!el) return;

      const active = document.activeElement;
      if (active === el) {
        el.textContent = title;
        cancelLiveRaf();
        setLiveTitle("");
        liveRafRef.current = requestAnimationFrame(() => {
          setLiveTitle(title);
          liveRafRef.current = null;
        });
      } else if (!active || active === document.body) {
        cancelLiveRaf();
        setLiveTitle("");
        el.textContent = title;
        el.focus({ preventScroll: true });
      }
    };

    window.addEventListener(ROUTE_TITLE_UPDATED_EVENT, onTitleUpdated);
    return () => {
      window.removeEventListener(ROUTE_TITLE_UPDATED_EVENT, onTitleUpdated);
      cancelLiveRaf();
    };
  }, []);

  useEffect(() => {
    if (prevRouteKeyRef.current === null) {
      prevRouteKeyRef.current = routeKey;
      prevTitleRef.current = document.title.trim();
      lastAnnouncedTitleRef.current = prevTitleRef.current;
      return;
    }

    if (prevRouteKeyRef.current === routeKey) {
      return;
    }

    prevRouteKeyRef.current = routeKey;

    if (window.location.hash) {
      prevTitleRef.current = document.title.trim();
      lastAnnouncedTitleRef.current = prevTitleRef.current;
      return;
    }

    const previousTitle = prevTitleRef.current;
    let done = false;
    let rafId: number | null = null;
    let timerId: number | null = null;
    let observer: MutationObserver | null = null;

    const cleanupWaiters = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const focusTopWithTitle = () => {
      if (done) return;
      done = true;
      cleanupWaiters();

      const el = targetRef.current;
      if (!el) return;

      const title = document.title.trim();
      prevTitleRef.current = title;
      lastAnnouncedTitleRef.current = title;

      setLiveTitle("");
      cancelLiveRaf();
      el.textContent = title;
      el.focus({ preventScroll: true });
    };

    const currentTitle = document.title.trim();
    if (currentTitle && currentTitle !== previousTitle) {
      rafId = requestAnimationFrame(focusTopWithTitle);
    } else {
      observer = new MutationObserver(() => {
        const nextTitle = document.title.trim();
        if (nextTitle && nextTitle !== previousTitle) {
          rafId = requestAnimationFrame(focusTopWithTitle);
        }
      });
      observer.observe(document.head, {
        childList: true,
        characterData: true,
        subtree: true,
      });
      timerId = window.setTimeout(focusTopWithTitle, TITLE_WAIT_TIMEOUT_MS);
    }

    return cleanupWaiters;
  }, [routeKey]);

  const handleBlur = () => {
    cancelLiveRaf();
    if (targetRef.current) {
      targetRef.current.textContent = "";
    }
    setLiveTitle("");
  };

  return (
    <>
      <div
        ref={targetRef}
        tabIndex={-1}
        className="visually-hidden route-focus-target"
        onBlur={handleBlur}
      />
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {liveTitle}
      </div>
    </>
  );
}

export function RouteFocusManager() {
  return (
    <Suspense fallback={null}>
      <RouteFocusManagerInner />
    </Suspense>
  );
}
