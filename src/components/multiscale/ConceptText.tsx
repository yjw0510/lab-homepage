"use client";

import "katex/dist/katex.min.css";
import katex from "katex";

/** One paragraph of plain text with inline math between dollar signs. */
export function ConceptText({ text, className }: { text: string; className?: string }) {
  // Split on $...$ keeping the delimiters as capture groups
  const parts = text.split(/(\$[^$]+\$)/g);

  return (
    <p className={className}>
      {parts.map((part, i) => {
        if (part.startsWith("$") && part.endsWith("$")) {
          const latex = part.slice(1, -1);
          const html = katex.renderToString(latex, {
            throwOnError: false,
            displayMode: false,
          });
          return (
            <span
              key={i}
              className="scientific-inline-math"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </p>
  );
}
