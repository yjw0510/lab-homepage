import { describe, expect, it } from "vitest";
import type { ResearchTopic } from "@/types/topic";
import {
  AB_INITIO_LABEL,
  OTHER_LABEL,
  getAllTopics,
  getLabelIdsForPublication,
  getTopicPapers,
  getTopicsForPublication,
} from "./topics";
import { getAllPublications } from "./publications";

const topic = (id: string, tags: string[], kind?: ResearchTopic["kind"]): ResearchTopic => ({
  id,
  tags,
  kind,
  title: id,
  titleKo: id,
  short: "",
  shortKo: "",
  intro: "",
  introKo: "",
  tagline: "",
  taglineKo: "",
  description: "",
  descriptionKo: "",
  icon: "",
  color: "",
  gridSpan: [1, 1],
});

const topics = [
  topic("polymers", ["Polymer", "Brush"]),
  topic("water", ["Water"], "research"),
  topic("future", ["Water"], "future"),
];
const papers = [
  { slug: "both", tags: ["Brush", "Water"] },
  { slug: "twice", tags: ["Polymer", "Brush"] },
  { slug: "neither", tags: ["Imaging"] },
  { slug: "untagged", tags: [] },
];

describe("topics and papers", () => {
  const relation = getTopicPapers(topics, papers);

  it("puts a paper under every research topic it shares a tag with, once each", () => {
    expect(relation.topicIds.both).toEqual(["polymers", "water"]);
    expect(relation.topicIds.twice).toEqual(["polymers"]);
    expect(relation.slugs.polymers).toEqual(["both", "twice"]);
    expect(relation.slugs.water).toEqual(["both"]);
  });

  it("leaves a paper no research topic claims without a topic, and labels it on the list", () => {
    expect(relation.topicIds.neither).toEqual([]);
    expect(relation.topicIds.untagged).toEqual([]);
    expect(getLabelIdsForPublication({ tags: [] })).toEqual([OTHER_LABEL]);
  });

  it("gives a future topic no papers, whatever its tags", () => {
    expect(relation.slugs.future).toEqual([]);
  });

  it("replaces the topics of an ab initio paper on the publication list alone", () => {
    const tagged = getAllPublications().filter((p) => p.tags.includes("Ab Initio"));
    expect(tagged.length).toBeGreaterThan(0);
    for (const paper of tagged) {
      expect(getLabelIdsForPublication(paper)).toEqual([AB_INITIO_LABEL]);
      expect(getTopicsForPublication(paper).map((t) => t.id)).not.toContain(AB_INITIO_LABEL);
    }
  });

  it("gives every research topic a published paper", () => {
    const { slugs } = getTopicPapers(getAllTopics(), getAllPublications());
    const research = getAllTopics().filter((t) => t.kind !== "future");
    expect(research.filter((t) => slugs[t.id].length === 0)).toEqual([]);
  });
});
