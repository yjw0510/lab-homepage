export interface Publication {
  slug: string;
  title: string;
  authors: string[];
  journal: string;
  year: number;
  /** First online publication (YYYY-MM-DD, from Crossref); orders papers within a year. */
  date?: string;
  volume?: number;
  issue?: number;
  pages?: string;
  doi?: string;
  tags: string[];
  impactFactor?: number;
  coverImage?: string;
  featured?: boolean;
  firstAuthors?: string[];
  correspondingAuthors?: string[];
}

/** What the lists send to the browser. */
export type PublicationSummary = Pick<
  Publication,
  | "slug"
  | "title"
  | "authors"
  | "firstAuthors"
  | "correspondingAuthors"
  | "journal"
  | "year"
  | "date"
  | "volume"
  | "issue"
  | "pages"
  | "doi"
  | "tags"
  | "featured"
>;

export type ManuscriptStatus = "underReview" | "submitted" | "inPreparation";

export interface Manuscript {
  title: string;
  authors: string[];
  firstAuthors?: string[];
  correspondingAuthors?: string[];
  status: ManuscriptStatus;
  workingTitle?: boolean;
  /** Public preprint, when one exists. */
  preprint?: { label: string; url: string };
}
