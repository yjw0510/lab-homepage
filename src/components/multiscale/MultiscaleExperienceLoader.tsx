"use client";

import dynamic from "next/dynamic";
import { MOBILE_STAGE_HEIGHT, MULTISCALE_FRAME } from "./visualRules";

const MultiscalePinned = dynamic(
  () =>
    import("./MultiscalePinned").then((m) => m.MultiscalePinned),
  {
    ssr: false,
    loading: () => (
      // The frame that replaces it, with its rules drawn and its cells empty, so nothing jumps
      // when the bundle arrives. Below 900px the same parts are stacked.
      <div aria-busy="true" className="flex min-h-[calc(100dvh-4rem-1px)] items-center justify-center">
        <div className={`${MULTISCALE_FRAME} max-[899px]:hidden`}>
          <div className="h-24 border-b border-border bg-surface-raised" />
          <div className="h-24 border-b border-l border-border bg-surface-raised" />
          <div className="border-b border-border" />
          <div className="row-span-2 space-y-4 border-l border-border p-6">
            <div className="h-3 w-24 bg-muted" />
            <div className="h-6 w-3/4 bg-muted" />
            <div className="h-3 w-full bg-muted/70" />
            <div className="h-3 w-5/6 bg-muted/70" />
          </div>
          <div className="bg-surface-sunken" />
          <div className="h-[152px] border-t border-border-strong bg-surface-raised" />
          <div className="border-l border-t border-border border-t-border-strong bg-surface-raised" />
        </div>
        <div className="w-full self-start min-[900px]:hidden">
          <div className="h-24 border-b border-border bg-surface-raised" />
          <div className="h-24 border-b border-border bg-surface-raised" />
          <div className="h-12 border-b border-border" />
          <div className="bg-surface-sunken" style={{ height: MOBILE_STAGE_HEIGHT }} />
        </div>
      </div>
    ),
  }
);

export function MultiscaleExperienceLoader({
  lang,
}: {
  lang: string;
}) {
  return (
    <div
      role="region"
      aria-label={
        lang === "ko"
          ? "방법별 3D 그림과 설명"
          : "3D figures and explanations for each method"
      }
    >
      <MultiscalePinned lang={lang} />
    </div>
  );
}
