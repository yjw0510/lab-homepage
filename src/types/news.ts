export interface NewsItem {
  slug: string;
  title: string;
  date: string;
  category: "publication" | "award" | "member" | "recruiting" | "event" | "general";
  summary: string;
  titleKo?: string;
  summaryKo?: string;
  content?: string;
  image?: string;
  /** Site path (no locale prefix) the title links to, e.g. "/contact". */
  link?: string;
  /** Ids of the research topics that the text of the item names. */
  subjects?: string[];
}
