import { describe, expect, it } from "vitest";
import { getAllNews } from "@/lib/news";
import { getAllPublications } from "@/lib/publications";
import { getStories, groupBySubjects } from "./stories";

const stories = getStories({
  news: getAllNews(),
  papers: getAllPublications(),
  subjectsOf: (paper) => paper.tags,
  published: "In {journal}.",
  lang: "ko",
});

describe("news stories", () => {
  it("adds only papers with a day of publication on or after the opening of the lab", () => {
    const opening = getAllNews().map((item) => item.date).sort()[0];
    const papers = getAllPublications().filter((paper) => paper.date && paper.date >= opening);
    expect(stories.filter((story) => story.journal).map((story) => story.slug).sort()).toEqual(
      papers.map((paper) => paper.slug).sort(),
    );
  });

  it("runs from the newest to the oldest and keeps every announcement", () => {
    const dates = stories.map((story) => story.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(stories.filter((story) => !story.journal)).toHaveLength(getAllNews().length);
  });

  it("puts neighbours about the same subjects in one group", () => {
    const story = (slug: string, subjects: string[]) => ({ ...stories[0], slug, subjects });
    const groups = groupBySubjects([story("a", ["x"]), story("b", ["x"]), story("c", ["y"]), story("d", ["x"])]);
    expect(groups.map((group) => group.map((s) => s.slug))).toEqual([["a", "b"], ["c"], ["d"]]);
  });
});
