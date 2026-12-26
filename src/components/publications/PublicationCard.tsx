import Link from "next/link";
import type { PublicationSummary } from "@/types/publication";
import { openFromList } from "./BackToList";
import { keepCompounds } from "./keepCompounds";
import { PublicationEntry } from "./PublicationEntry";

/** A published paper in the list. The title opens its page here and the journal opens the paper itself. */
export function PublicationCard({
  publication: { slug, title, journal, doi, ...people },
  lang,
  readPaper,
}: {
  publication: PublicationSummary;
  lang: string;
  /** "Read the paper", for a reader who hears only the name of the journal. */
  readPaper: string;
}) {
  return (
    <PublicationEntry
      authors={people.authors}
      firstAuthors={people.firstAuthors}
      correspondingAuthors={people.correspondingAuthors}
      lang={lang}
      title={
        <Link lang="en" href={`/${lang}/publications/${slug}`} onNavigate={() => openFromList(slug)} className="link scroll-mt-32">
          {keepCompounds(title)}
        </Link>
      }
    >
      {doi ? (
        <a
          href={`https://doi.org/${doi}`}
          target="_blank"
          rel="noopener noreferrer"
          className="link scroll-mt-32 max-md:inline-flex max-md:min-h-11 max-md:items-center"
        >
          <span lang="en">{journal}</span>
          <span className="sr-only">, {readPaper}</span>
        </a>
      ) : (
        <span lang="en" className="max-md:inline-flex max-md:min-h-11 max-md:items-center">
          {journal}
        </span>
      )}
    </PublicationEntry>
  );
}
