import type { NewsItem } from "@/types/news";
import type { PublicationSummary } from "@/types/publication";

/** One entry of the news page. */
export interface Story {
  slug: string;
  title: string;
  /** Site path without the locale. */
  link?: string;
  text: string;
  /** Where a paper came out. Its title and its journal stay in English on both pages. */
  journal?: string;
  /** YYYY-MM-DD */
  date: string;
  /** Subjects of the lab that the entry is about, shown beside it. */
  subjects: string[];
}

/** The announcements and the papers that came out since the first of them, newest first. A paper
 *  without its day of publication waits until data/ has one. */
export function getStories({
  news,
  papers,
  subjectsOf,
  published,
  lang,
}: {
  news: NewsItem[];
  papers: PublicationSummary[];
  subjectsOf: (paper: PublicationSummary) => string[];
  /** The sentence of a paper, with `{journal}` in the place of the journal. */
  published: string;
  lang: string;
}): Story[] {
  const ko = lang === "ko";
  const opening = news.map(({ date }) => date).sort()[0];
  return [
    ...news.map((item) => ({
      slug: item.slug,
      title: (ko && item.titleKo) || item.title,
      link: item.link,
      text: (ko && item.summaryKo) || item.summary,
      date: item.date,
      subjects: item.subjects ?? [],
    })),
    ...papers.flatMap((paper) =>
      paper.date && opening && paper.date >= opening
        ? [
            {
              slug: paper.slug,
              title: paper.title,
              link: `/publications/${paper.slug}`,
              text: published,
              journal: paper.journal,
              date: paper.date,
              subjects: subjectsOf(paper),
            },
          ]
        : [],
    ),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

/** Neighbours about the same subjects share one set of pictures, and neighbours without any a block. */
export function groupBySubjects(stories: Story[]): Story[][] {
  const groups: Story[][] = [];
  for (const story of stories) {
    const last = groups.at(-1);
    if (last && last[0].subjects.join() === story.subjects.join()) last.push(story);
    else groups.push([story]);
  }
  return groups;
}
