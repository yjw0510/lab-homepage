import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderInlineMarkdown, renderMarkdownBody } from "./markdown";

const html = (text: string, lang?: string, terms?: Set<string>) =>
  renderToStaticMarkup(createElement(Fragment, null, renderInlineMarkdown(text, "t", lang, terms)))
    // The order and nesting of the elements is under test, not their classes.
    .replace(/ (class|target|rel)="[^"]*"/g, "");

describe("renderInlineMarkdown", () => {
  it("renders a link that stands before bold text", () => {
    expect(html("See [the paper](https://example.org) for **details**.")).toBe(
      'See <a href="https://example.org">the paper</a> for <strong>details</strong>.',
    );
  });

  it("renders bold text that stands before a link", () => {
    expect(html("**Details** are in [the paper](/x).")).toBe(
      '<strong>Details</strong> are in <a href="/x">the paper</a>.',
    );
  });

  it("renders every kind of mark in the order it appears", () => {
    expect(html("`a` *b* [c](/c) **d** [e](/e) *f* `g`")).toBe(
      '<code>a</code> <em>b</em> <a href="/c">c</a> <strong>d</strong> <a href="/e">e</a> <em>f</em> <code>g</code>',
    );
  });

  it("reads a double asterisk as bold, not as italic", () => {
    expect(html("**a** and *b*")).toBe("<strong>a</strong> and <em>b</em>");
  });

  it("does not pair a lone asterisk with one from a bold mark", () => {
    expect(html("2 * 3 is **six**")).toBe("2 * 3 is <strong>six</strong>");
  });

  it("leaves marks inside code as they are written", () => {
    expect(html("`a * b * c` and *d*")).toBe("<code>a * b * c</code> and <em>d</em>");
  });

  it("opens external links in a new tab and internal links in the same one", () => {
    const markup = renderToStaticMarkup(
      createElement(Fragment, null, renderInlineMarkdown("[a](https://a.org) [b](/b)", "t")),
    );
    expect(markup).toMatch(/href="https:\/\/a\.org"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
    expect(markup).not.toMatch(/href="\/b"[^>]*target=/);
  });

  it("returns plain text unchanged", () => {
    expect(renderInlineMarkdown("plain text", "t")).toBe("plain text");
  });

  it("glosses the first Korean term outside the marks, once", () => {
    const used = new Set<string>();
    expect(html("[역장](/x) 다음의 역장과 역장", "ko", used)).toBe(
      '<a href="/x">역장</a> 다음의 역장(force field)\u2060과 역장',
    );
    expect(used.has("역장")).toBe(true);
  });

  it("joins an abbreviation to the English in one pair of brackets", () => {
    expect(html("머신러닝 역장(MLFF)은", "ko", new Set())).toBe("머신러닝 역장(machine-learning force field, MLFF)\u2060은");
  });
});

describe("renderMarkdownBody", () => {
  it("handles a list item that mixes a link and bold text", () => {
    const markup = renderToStaticMarkup(
      createElement(Fragment, null, renderMarkdownBody("- [a](/a) and **b**\n\nlast")),
    );
    expect(markup).toContain('href="/a"');
    expect(markup).toMatch(/<strong[^>]*>b<\/strong>/);
    expect(markup.match(/<p /g)).toHaveLength(2);
  });
});
