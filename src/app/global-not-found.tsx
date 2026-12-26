import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { AppShell } from "./shell";
import { LocalePrefixRedirect } from "@/components/layout/LocalePrefixRedirect";
import { Wordmark } from "@/components/layout/Wordmark";

export const metadata: Metadata = {
  title: "404 | Yu Lab",
  description: "Page not found",
};

/**
 * The 404 for any URL that matches no route.
 *
 * `not-found.tsx` cannot serve this once the app has two root layouts, one per route group —
 * there is no single layout left to compose a global 404 from, so Next falls back to its own
 * stock English page. On a static export that page is `out/404.html`, which is what GitHub Pages
 * returns for every unmatched URL, so the site was answering with an unstyled `<html>` carrying
 * no `lang` at all: the same WCAG 3.1.1 defect the two-root-layout change was made to close.
 * `global-not-found` is Next's answer for exactly this case and must return a whole document
 * (docs/01-app/03-api-reference/03-file-conventions/not-found.md:45-72,123).
 *
 * It sits outside `[lang]`, so like the redirect stub it has no dictionary and answers in both
 * languages rather than picking one: one link home per language, since `/` lands on English.
 * The wordmark is not a link for the same reason.
 */
export default function GlobalNotFound() {
  return (
    <AppShell lang="en">
      <LocalePrefixRedirect />
      <header className="mx-auto flex min-h-16 w-full max-w-6xl items-center px-6 sm:px-8">
        <Wordmark />
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-8 pb-16 text-body text-foreground sm:px-8 md:pt-10">
        <h1 className="text-page">404</h1>
        <p lang="ko" className="mt-4">
          페이지를 찾을 수 없습니다.
        </p>
        <p>Page not found.</p>
        <p className="mt-4 flex flex-wrap gap-x-8">
          <Link href="/ko" lang="ko" hrefLang="ko" className="link inline-flex min-h-12 items-center">
            한국어 홈
          </Link>
          <Link href="/en" hrefLang="en" className="link inline-flex min-h-12 items-center">
            English home
          </Link>
        </p>
      </main>
    </AppShell>
  );
}
