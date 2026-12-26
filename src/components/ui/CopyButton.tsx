"use client";

import { useState } from "react";

/** Copies `text`. The button keeps the width of the longer of its two labels. */
export function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" onClick={copy} className="min-h-12 text-body text-foreground">
      <span className="grid text-left *:col-start-1 *:row-start-1">
        <span className={copied ? "invisible" : "link"}>{label}</span>
        <span role="status" className={copied ? undefined : "invisible"}>
          {copied ? copiedLabel : <span aria-hidden="true">{copiedLabel}</span>}
        </span>
      </span>
    </button>
  );
}
