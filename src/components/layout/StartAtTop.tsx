"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Without the language, whose switch keeps the reader in place. */
const pageOf = (pathname: string) => pathname.split("/").slice(2).join("/").replace(/\/$/, "");

/**
 * A page that a link opens begins at its top. Next.js leaves the scroll position alone when the first
 * element of the new page is still inside the window, and the sticky masthead then covers the title
 * (docs/app/api-reference/components/link.md, "scroll"). Back and Forward keep the position that the
 * browser restores, and an address with the id of an element goes to that element.
 */
export function StartAtTop() {
  const page = pageOf(usePathname());
  const shown = useRef(page);
  /** The page that Back or Forward is about to show. */
  const restored = useRef<string | null>(null);

  useEffect(() => {
    const onPop = () => {
      const next = pageOf(window.location.pathname);
      restored.current = next === shown.current ? null : next;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    const back = restored.current === page;
    restored.current = null;
    const target = window.location.hash.slice(1);
    if (!back && !(target && document.getElementById(target))) window.scrollTo(0, 0);
  }, [page]);

  return null;
}
