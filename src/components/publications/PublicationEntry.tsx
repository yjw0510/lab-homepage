import type { ReactNode } from "react";
import { AuthorList } from "./AuthorList";

/** One paper: its title, its authors, and a line about where it is. */
export function PublicationEntry({
  title,
  authors,
  firstAuthors,
  correspondingAuthors,
  lang,
  children,
}: {
  title: ReactNode;
  authors: string[];
  firstAuthors?: string[];
  correspondingAuthors?: string[];
  lang: string;
  children: ReactNode;
}) {
  // Bibliography: titles, journals and author names stay in their published form in every locale, so
  // the untranslated-English gate skips this subtree.
  return (
    <article data-bibliographic className="text-body text-foreground">
      <h3 className="text-entry break-keep">{title}</h3>
      <p className="mt-1.5">
        <AuthorList lang={lang} authors={authors} firstAuthors={firstAuthors} correspondingAuthors={correspondingAuthors} />
      </p>
      <p>{children}</p>
    </article>
  );
}
