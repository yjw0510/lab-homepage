import { fullFont, siteFont, titleHangul, titleLatin } from "./fonts";
import { THEME_SCRIPT } from "@/providers/theme";

// Pretendard sets the text and carries the whole scientific character set: Å µ ≈ → superscripts,
// subscripts, Greek and tabular figures. `siteFont` holds the characters the site shows and is the
// only one downloaded for them. `fullFont` covers every other character. The titles have a face of
// their own in two files, one for each script (scripts/subset-font.py, tools/fonts).
const fonts = [siteFont, fullFont, titleLatin, titleHangul].map((font) => font.variable).join(" ");

/**
 * The `<html>`/`<body>` shell, shared by the two root layouts.
 *
 * There are two because `lang` has to be in the static HTML. With a single root layout above
 * `[lang]` the only place that knows the locale is a client effect, so every one of the ~20
 * Korean pages shipped `<html lang="en">` over Hangul and only corrected after hydration —
 * which crawlers, translation tools and reader modes never see. Next's answer is to drop the
 * top-level layout and give each route group its own root
 * (docs/01-app/01-getting-started/02-project-structure.md, "Creating multiple root layouts").
 */
export function AppShell({ lang, children }: { lang: string; children: React.ReactNode }) {
  return (
    <html
      lang={lang}
      className={`${fonts} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* A plain script runs while the HTML is parsed. `beforeInteractive` waits for the Next
            bundle, and on a slow connection the light page stays on screen until then
            (docs/app/guides/preventing-flash-before-hydration.md). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground break-keep">
        {children}
      </body>
    </html>
  );
}
