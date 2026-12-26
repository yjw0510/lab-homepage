import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getAllPublications } from "@/lib/publications";
import { manuscripts } from "../../../data/manuscripts";
import { AuthorList } from "./AuthorList";

const papers = [...getAllPublications(), ...manuscripts];

/** What stands on the page: the marks, without the words for a screen reader. */
const visible = (html: string) =>
  html
    .replace(/<span class="sr-only">.*?<\/span>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

describe("author list", () => {
  it("marks exactly the first and corresponding authors of every paper in the data", () => {
    for (const paper of papers) {
      const first = paper.firstAuthors ?? [];
      const expected = paper.authors
        .map(
          (author) =>
            author +
            (first.length > 1 && first.includes(author) ? "\u2020" : "") +
            (paper.correspondingAuthors?.includes(author) ? "*" : ""),
        )
        .join(", ");
      expect(visible(renderToStaticMarkup(<AuthorList {...paper} />))).toBe(expected);
    }
  });

  it("can leave a single first author unmarked, because that author is listed first", () => {
    for (const { title, authors, firstAuthors = [] } of papers) {
      if (firstAuthors.length === 1) expect(authors[0], title).toBe(firstAuthors[0]);
    }
  });

  it("names every role in words on the page of a paper", () => {
    const html = renderToStaticMarkup(
      <AuthorList lang="ko" spellOut authors={["A", "B", "C"]} firstAuthors={["A", "B"]} correspondingAuthors={["B"]} />,
    );
    expect(visible(html)).toBe("A (공동 제1저자), B (공동 제1저자 겸 교신저자), C");
  });
});
