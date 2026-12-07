"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function ProgressTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;
  const [active, setActive] = useState(false);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentKey = `${window.location.pathname}${window.location.search}`;
        const nextKey = `${nextUrl.pathname}${nextUrl.search}`;
        if (nextKey !== currentKey) {
          setActive(true);
        }
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActive(false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [routeKey]);

  return (
    <div
      aria-hidden="true"
      className={`fixed top-0 left-0 right-0 z-[70] h-[2.5px] overflow-hidden pointer-events-none transition-opacity duration-200 ${
        active ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="wc-progress-bar h-full w-full bg-gradient-to-r from-indigo-600 via-blue-400 to-indigo-500" />
    </div>
  );
}

/**
 * Global non-blocking route transition progress bar matched to the WorkComposer gradient.
 */
export default function TopProgressBar() {
  return (
    <Suspense fallback={null}>
      <ProgressTracker />
    </Suspense>
  );
}
