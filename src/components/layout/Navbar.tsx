"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { navigation } from "../../../data/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageToggle } from "./LanguageToggle";
import { Wordmark } from "./Wordmark";
import { withBasePath } from "@/lib/basePath";
import { cn } from "@/lib/utils";
import type { Dictionary } from "@/app/[lang]/dictionaries";

/** The masthead reads only its own part of the dictionary. The rest would travel to the browser
 *  with every page. */
type NavDictionary = Pick<Dictionary, "nav">;

const navKeyMap: Record<(typeof navigation)[number]["href"], keyof Dictionary["nav"]> = {
  "/": "home",
  "/multiscale": "multiscale",
  "/research-topics": "topics",
  "/publications": "publications",
  "/people": "people",
  "/news": "news",
  "/funding": "funding",
  "/contact": "contact",
};

/** The same yarn under the same light in two dyes. */
const knit = (dye: "light" | "dark") =>
  `image-set(${[1, 2, 3].map((x) => `url(${withBasePath(`/knit/${dye}-${x}x.webp`)}) ${x}x`).join(", ")})`;

function NavLinks({
  lang,
  dict,
  pathname,
  variant,
  onNavigate,
}: {
  lang: string;
  dict: NavDictionary;
  pathname: string;
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  return (
    <>
      {navigation.map((item) => {
        const localizedHref =
          item.href === "/" ? `/${lang}` : `/${lang}${item.href}`;
        const isActive =
          item.href === "/"
            ? pathname === `/${lang}` || pathname === `/${lang}/`
            : pathname.startsWith(`/${lang}${item.href}`);
        const label = dict.nav[navKeyMap[item.href]];
        return (
          <Link
            key={item.href}
            href={localizedHref}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              variant === "desktop"
                ? "px-[0.6rem] py-2 text-[1.0625rem] font-[600] xl:px-3"
                : "text-entry flex min-h-13 items-center px-6 sm:px-8",
              "text-foreground underline-offset-[7px]",
              isActive ? "underline decoration-2" : "decoration-1 hover:underline",
            )}
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}

export function Navbar({ lang, dict }: { lang: string; dict: NavDictionary }) {
  const pathname = usePathname();
  /** The path the menu was opened on. Going back changes the path, and the menu closes with it. */
  const [openOn, setOpenOn] = useState<string | null>(null);
  const mobileOpen = openOn === pathname;
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenOn(null);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <nav aria-label={dict.nav.mainLabel} className="knit sticky top-0 z-50 [@media(max-height:500px)]:relative"
      style={{ "--knit-light": knit("light"), "--knit-dark": knit("dark") } as React.CSSProperties}
    >
      <div className="relative mx-auto max-w-6xl px-6 sm:px-8">
        {/* Skip link starts at the wordmark's left edge so, when focused, it covers the
            wordmark whole instead of half of it. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-5 focus:top-3 focus:z-[60] focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:text-foreground sm:focus:left-7"
        >
          {dict.nav.skipToContent}
        </a>
        {/* Wraps rather than overflows. The icon buttons are sized in rem, so at a
            200% text-resize setting three of them plus the brand ran 81px past a
            390px viewport and the menu button left the screen entirely: no way to
            reach the navigation at all. Wrapping costs nothing at normal text, where
            the row still fits on one line. */}
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-y-1 py-1">
          {/* Brand mark */}
          <Link href={`/${lang}`} className="flex min-h-11 items-center">
            <Wordmark />
          </Link>

          {/* Desktop nav */}
          <div className="hidden items-center lg:flex">
            <NavLinks
              lang={lang}
              dict={dict}
              pathname={pathname}
              variant="desktop"
            />
            <div className="ml-2 flex items-center gap-1">
              <LanguageToggle lang={lang} />
              <ThemeToggle lang={lang} />
            </div>
          </div>

          {/* Mobile controls */}
          <div className="flex items-center gap-2 lg:hidden">
            <LanguageToggle lang={lang} />
            <ThemeToggle lang={lang} />
            <button
              ref={buttonRef}
              onClick={() => setOpenOn(mobileOpen ? null : pathname)}
              className="flex h-11 w-11 items-center justify-center text-foreground"
              aria-label={
                mobileOpen
                  ? lang === "ko"
                    ? "메뉴 닫기"
                    : "Close menu"
                  : lang === "ko"
                    ? "메뉴 열기"
                    : "Open menu"
              }
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-sheet"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" strokeWidth={1.75} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile sheet below the masthead, over a scrim that closes it on an
          outside tap and gives the sheet an edge. The sheet lies on the ground of the page, without
          the knit. It scrolls by itself when it is taller than the screen. */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-full h-[calc(100dvh-100%)] bg-[rgba(16,15,15,0.45)] lg:hidden"
          onClick={() => setOpenOn(null)}
        />
      )}
      {mobileOpen && (
        <div
          id="mobile-nav-sheet"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain bg-background py-3 lg:hidden"
        >
          <div className="[@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2">
            <NavLinks
              lang={lang}
              dict={dict}
              pathname={pathname}
              variant="mobile"
              onNavigate={() => setOpenOn(null)}
            />
          </div>
        </div>
      )}
    </nav>
  );
}
