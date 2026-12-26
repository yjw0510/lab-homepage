import { topics } from "../../data/topics";
import type { ResearchTopic, TopicPapers } from "@/types/topic";
import type { Publication } from "@/types/publication";

type Tagged = Pick<Publication, "tags">;

export function getAllTopics(): ResearchTopic[] {
  return topics;
}

/**
 * A paper belongs to every research topic it shares a tag with. A paper that shares none is on the
 * publication list alone. A "future" topic holds no papers.
 */
export function getTopicsForPublication(
  pub: Tagged,
  allTopics: ResearchTopic[] = topics,
): ResearchTopic[] {
  return allTopics.filter(
    (topic) =>
      (!topic.kind || topic.kind === "research") &&
      topic.tags.some((t) => pub.tags.includes(t)),
  );
}

/** The relation read from both ends. The topic index, the wires, the paper lists and the panel all
 *  take it from here. */
export function getTopicPapers(
  allTopics: ResearchTopic[],
  pubs: Pick<Publication, "slug" | "tags">[],
): TopicPapers {
  const topicIds = Object.fromEntries(
    pubs.map((p) => [p.slug, getTopicsForPublication(p, allTopics).map((t) => t.id)]),
  );
  return {
    topicIds,
    slugs: Object.fromEntries(
      allTopics.map((t) => [
        t.id,
        pubs.filter((p) => topicIds[p.slug].includes(t.id)).map((p) => p.slug),
      ]),
    ),
  };
}

/**
 * Publication-list label for ab initio (DFT, TD-DFT) papers. It names the method, so it is
 * kept apart from the research topics: a paper tagged "Ab Initio" shows this label in place
 * of its topic's, and the Research Topics page does not list it.
 */
export const AB_INITIO_LABEL = "ab-initio";

/** Publication-list label for the papers no research topic claims. */
export const OTHER_LABEL = "misc";

/** The name of a label. A topic has the same short name everywhere on the site, and the other two take
 *  theirs from the dictionary. */
export function getLabelName(id: string, lang: string, names: { abInitio: string; other: string }): string {
  const topic = topics.find((t) => t.id === id);
  if (topic) return lang === "ko" ? topic.shortKo : topic.short;
  return id === AB_INITIO_LABEL ? names.abInitio : names.other;
}

export function getLabelIdsForPublication(pub: Tagged): string[] {
  if (pub.tags.includes("Ab Initio")) return [AB_INITIO_LABEL];
  const ids = getTopicsForPublication(pub).map((t) => t.id);
  return ids.length > 0 ? ids : [OTHER_LABEL];
}
