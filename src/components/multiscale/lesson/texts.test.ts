import { describe, expect, it } from "vitest";
import { LEVELS } from "../scrollState";
import { LESSON_TEXT } from "./texts";
import type { LessonText } from "./types";

const notes = (text: LessonText) => [...text.steps, text.repeat];
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
/** The terms of an equation, by the ink of the brace under each. */
const braces = (math: string) => [...math.matchAll(/<mtext class="ko" style="color:([^"]+)"/g)].map(([, ink]) => ink);

describe.each(LEVELS.map(({ id }) => id))("%s lesson text", (id) => {
  const { ko, en } = LESSON_TEXT[id];

  it.each([["ko", ko], ["en", en]] as const)("%s has five steps, a repeat and a curve", (_, text) => {
    expect(text.steps).toHaveLength(5);
    for (const note of notes(text)) for (const part of [note.title, note.text, note.math]) expect(part).not.toBe("");
    for (const { tab } of text.steps) expect(tab).not.toBe("");
    for (const part of [text.title, text.lead, text.curve.x, text.curve.y]) expect(part).not.toBe("");
  });

  // The stage colours its arrows and surfaces after these inks, so the two locales must agree.
  it("gives every equation the same terms in the same inks in both languages", () => {
    expect(notes(en).map(({ math }) => braces(math))).toEqual(notes(ko).map(({ math }) => braces(math)));
    expect(en.curve.series).toHaveLength(ko.curve.series.length);
  });

  it("follows the site's inks and keeps dashes out", () => {
    for (const part of strings([ko, en])) {
      expect(part).not.toMatch(/#[0-9a-f]{6}/i);
      expect(part).not.toMatch(/[—–]/);
    }
  });
});
