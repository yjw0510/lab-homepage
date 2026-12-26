"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

/**
 * A real link to the same page in the other language, so it opens in a new tab and crawlers can
 * follow it. The visible text is the target language's own name and is also the accessible name
 * (WCAG 2.5.3), marked with that language so a screen reader voices it correctly.
 */
export function LanguageToggle({ lang }: { lang: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const targetLang = lang === "ko" ? "en" : "ko";
  const targetPathname = pathname.replace(`/${lang}`, `/${targetLang}`);

  return (
    <Link
      href={targetPathname}
      hrefLang={targetLang}
      lang={targetLang}
      scroll={false}
      className="flex min-h-11 items-center px-2.5 text-[1.0625rem] text-foreground decoration-1 underline-offset-[7px] hover:underline"
      onClick={(e) => {
        // The static href has no query, so a plain click carries it over (the multiscale
        // ?step=). Modified clicks keep the browser's own behaviour.
        const search = window.location.search;
        if (!search || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push(`${targetPathname}${search}`, { scroll: false });
      }}
    >
      {targetLang === "ko" ? "한국어" : "English"}
    </Link>
  );
}
