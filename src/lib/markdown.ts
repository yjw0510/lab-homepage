import React from "react";
import { wrapKoreanTerms } from "./terminology";

export interface MarkdownSection {
  title: string;
  body: string;
}

/**
 * Parse markdown content into sections split by ## headings.
 */
export function parseMarkdownSections(content: string): MarkdownSection[] {
  if (!content) return [];

  const lines = content.split("\n");
  const sections: MarkdownSection[] = [];
  let currentTitle = "";
  let currentBody: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^## (.+)$/);
    if (headingMatch) {
      if (currentTitle) {
        sections.push({
          title: currentTitle,
          body: currentBody.join("\n").trim(),
        });
      }
      currentTitle = headingMatch[1];
      currentBody = [];
    } else if (currentTitle) {
      currentBody.push(line);
    }
  }

  if (currentTitle) {
    sections.push({
      title: currentTitle,
      body: currentBody.join("\n").trim(),
    });
  }

  return sections;
}

/** The inline marks. Where two of them match at the same place, the first in this list wins. */
const INLINE_MARKS: readonly {
  pattern: RegExp;
  render: (match: RegExpExecArray, key: string) => React.ReactElement;
}[] = [
  {
    // **bold**
    pattern: /\*\*(.+?)\*\*/,
    render: (match, key) =>
      React.createElement("strong", { key, className: "type-lead text-foreground" }, match[1]),
  },
  {
    // *italic*. No asterisk inside or right after it, so that it never takes half of a bold mark.
    pattern: /\*([^*]+)\*(?!\*)/,
    render: (match, key) => React.createElement("em", { key }, match[1]),
  },
  {
    // [text](url)
    pattern: /\[(.+?)\]\((.+?)\)/,
    render: (match, key) => {
      const external = match[2].startsWith("http");
      return React.createElement(
        "a",
        {
          key,
          href: match[2],
          className: "text-foreground underline decoration-1 underline-offset-[3px] hover:decoration-2 transition-colors",
          target: external ? "_blank" : undefined,
          rel: external ? "noopener noreferrer" : undefined,
        },
        match[1],
      );
    },
  },
  {
    // `code`
    pattern: /`(.+?)`/,
    render: (match, key) =>
      React.createElement(
        "code",
        { key, className: "px-1.5 py-0.5 text-sm bg-muted text-foreground font-mono" },
        match[1],
      ),
  },
];

/**
 * Render inline markdown formatting to React elements.
 * Handles: **bold**, *italic*, [links](url), inline `code`. The mark that starts first is
 * rendered first, and its text is not searched for further marks.
 * When lang is "ko", plain-text segments are post-processed to annotate
 * the first occurrence of each term in usedTerms with its English in brackets.
 */
export function renderInlineMarkdown(
  text: string,
  key?: string | number,
  lang?: string,
  usedTerms?: Set<string>,
): React.ReactNode {
  if (!text) return null;

  const parts: React.ReactNode[] = [];
  let remaining = text;

  while (remaining) {
    let first: { match: RegExpExecArray; render: (typeof INLINE_MARKS)[number]["render"] } | null = null;
    for (const { pattern, render } of INLINE_MARKS) {
      const match = pattern.exec(remaining);
      if (match && (!first || match.index < first.match.index)) first = { match, render };
    }
    if (!first) {
      parts.push(remaining);
      break;
    }
    const { match, render } = first;
    if (match.index > 0) parts.push(remaining.slice(0, match.index));
    parts.push(render(match, `${key}-m-${parts.length}`));
    remaining = remaining.slice(match.index + match[0].length);
  }

  // Post-process: annotate Korean terms in plain-text nodes
  if (lang === "ko" && usedTerms) {
    const processed = parts.map((part) => (typeof part === "string" ? wrapKoreanTerms(part, usedTerms) : part));
    return processed.length === 1 ? processed[0] : processed;
  }

  return parts.length === 1 ? parts[0] : parts;
}

/**
 * Render a markdown body (multi-line) to React elements.
 * Handles paragraphs, bullet lists (- and - **bold** rest), and blank lines.
 * When lang is "ko", annotates first occurrence of each Korean term
 * with its English in brackets.  Pass an external usedTerms Set to share
 * first-occurrence tracking across multiple calls (e.g. across sections).
 */
export function renderMarkdownBody(
  body: string,
  lang?: string,
  externalUsedTerms?: Set<string>,
): React.ReactNode[] {
  if (!body) return [];

  const usedTerms = lang === "ko" ? (externalUsedTerms ?? new Set<string>()) : undefined;
  const lines = body.split("\n");
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim() === "") continue;

    if (line.startsWith("- ")) {
      const content = line.slice(2);
      elements.push(
        React.createElement(
          "p",
          {
            key: `line-${i}`,
            className: "flex items-start gap-2 mb-2",
          },
          React.createElement("span", {
            className:
              "mt-[0.6em] h-1 w-1 flex-shrink-0 bg-border-strong",
          }),
          React.createElement(
            "span",
            null,
            renderInlineMarkdown(content, `line-${i}`, lang, usedTerms)
          )
        )
      );
    } else {
      elements.push(
        React.createElement(
          "p",
          { key: `line-${i}`, className: "mb-[0.5lh]" },
          renderInlineMarkdown(line, `line-${i}`, lang, usedTerms)
        )
      );
    }
  }

  return elements;
}
