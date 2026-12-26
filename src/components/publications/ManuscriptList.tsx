import type { Manuscript, ManuscriptStatus } from "@/types/publication";
import { keepCompounds } from "./keepCompounds";
import { PublicationEntry } from "./PublicationEntry";

const STATUS_ORDER: ManuscriptStatus[] = ["underReview", "submitted", "inPreparation"];

export interface ManuscriptListLabels {
  title: string;
  workingTitle: string;
  status: Record<ManuscriptStatus, string>;
}

/** Manuscripts in the order of their status, set like the published papers above them. The status stands
 *  where a published paper has its journal. */
export function ManuscriptList({
  manuscripts,
  lang,
  labels,
}: {
  manuscripts: Manuscript[];
  lang: string;
  labels: ManuscriptListLabels;
}) {
  if (manuscripts.length === 0) return null;

  return (
    <section>
      <h2 className="text-section text-foreground">{labels.title}</h2>
      <div className="mt-6 space-y-7">
        {STATUS_ORDER.flatMap((status) => manuscripts.filter((m) => m.status === status)).map((m) => (
          <PublicationEntry
            key={m.title}
            authors={m.authors}
            firstAuthors={m.firstAuthors}
            correspondingAuthors={m.correspondingAuthors}
            lang={lang}
            title={
              <>
                <span lang="en">{keepCompounds(m.title)}</span>
                {m.workingTitle && ` (${labels.workingTitle})`}
              </>
            }
          >
            <span className="max-md:inline-flex max-md:min-h-11 max-md:flex-wrap max-md:items-center">
              {labels.status[m.status]}
              {m.preprint && (
                <>
                  ,&nbsp;
                  <a
                    href={m.preprint.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link max-md:inline-flex max-md:min-h-11 max-md:items-center"
                  >
                    {m.preprint.label}
                  </a>
                </>
              )}
            </span>
          </PublicationEntry>
        ))}
      </div>
    </section>
  );
}
