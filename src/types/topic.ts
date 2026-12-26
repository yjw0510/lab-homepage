export interface ResearchTopic {
  id: string;
  title: string;
  titleKo: string;
  /** The name on the overview, a word or two. */
  short: string;
  shortKo: string;
  /** What the topic is about, in one sentence. */
  intro: string;
  introKo: string;
  tagline: string;
  taglineKo: string;
  description: string;
  descriptionKo: string;
  icon: string;
  color: string;
  gridSpan: [number, number];
  tags: string[];
  /** "research" (default) = tag-based paper mapping; "future" = no papers, static content */
  kind?: "research" | "future";
}

/** Which papers belong to which topic. Plain records, so the server can hand them to the client. */
export interface TopicPapers {
  /** Topic ids by paper slug. */
  topicIds: Record<string, string[]>;
  /** Paper slugs by topic id, in publication order. */
  slugs: Record<string, string[]>;
}
