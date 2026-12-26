"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { keepCompounds } from "@/components/publications/keepCompounds";
import { PublicationEntry } from "@/components/publications/PublicationEntry";
import type { PublicationSummary } from "@/types/publication";

/** The papers of the topic panel, newest first, set like the list of the publications page. */
export function TopicPaperList({
  papers,
  lang,
  renderTopics,
}: {
  papers: PublicationSummary[];
  lang: string;
  /** The other topics of a paper. */
  renderTopics: (slug: string) => ReactNode;
}) {
  return (
    <ul className="space-y-7 [&_h3]:text-[1.1875rem]">
      {[...papers]
        .sort((a, b) => b.year - a.year || (b.date ?? "").localeCompare(a.date ?? ""))
        .map((paper) => (
          <li key={paper.slug}>
            <PublicationEntry
              title={
                <Link href={`/${lang}/publications/${paper.slug}`} className="link">
                  {keepCompounds(paper.title)}
                </Link>
              }
              authors={paper.authors}
              firstAuthors={paper.firstAuthors}
              correspondingAuthors={paper.correspondingAuthors}
              lang={lang}
            >
              {paper.journal}, {paper.year}
            </PublicationEntry>
            {renderTopics(paper.slug)}
          </li>
        ))}
    </ul>
  );
}
