"use client";

import { useEffect, useRef, useState } from "react";
import type { SpecimenTier } from "@/lib/renderSpecimens";
import type { Box } from "./scaleAxis";
import { ScaleMethodRow } from "./ScaleMethodRow";
import {
  ScaleRuler,
  type Lang,
  type RulerReading,
  type ScaleMethod,
  type SpecimenKey,
  type Target,
  type Track,
} from "./ScaleRuler";
import { SPECIMENS_MEASURED } from "./scaleSpecimens.generated";

/** The static page is drawn for the two widths most readers have, and CSS shows one. From the first
 *  measurement on there is a single drawing at the real width. */
const SERVER_BOXES = [
  { box: { width: 1088, stacked: false, compact: false }, className: "max-md:hidden" },
  { box: { width: 342, stacked: true, compact: true }, className: "md:hidden" },
];

/** The length axis of the home page and the method rows that hang from it. Pointing at a specimen,
 *  a length, a bar or a row lights every method that covers it, in all of them at once. */
export function ScaleInstrument({
  methods,
  lang,
  learnMore,
}: {
  methods: ScaleMethod[];
  lang: Lang;
  learnMore: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<Box | null>(null);
  const [hovered, setHovered] = useState<Target | null>(null);
  const [focused, setFocused] = useState<Target | null>(null);
  const [pinned, setPinned] = useState<Target | null>(null);
  const [length, setLength] = useState(1);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => {
      setMeasured({
        width: entry.contentRect.width,
        // The rows change shape in CSS, so the ruler asks the same questions.
        stacked: !window.matchMedia("(width >= 48rem)").matches,
        compact: !window.matchMedia("(width >= 64rem)").matches,
      });
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // Reveal policy (DESIGN.md §5): figures are visible by default; JS adds .pre-reveal before
  // observing, .visible on intersect. The rulers and rules stay put, because they join.
  useEffect(() => {
    const figures = rootRef.current?.querySelectorAll(".multiscale-card-reveal");
    if (!figures) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.15 },
    );
    figures.forEach((figure) => {
      figure.classList.add("pre-reveal");
      observer.observe(figure);
    });
    return () => observer.disconnect();
  }, [methods]);

  // The reading line follows a specimen, unless the reader has fixed it on the axis.
  const follow = (target: Target) => {
    if (target.part === "specimen" && pinned?.part !== "axis") setLength(SPECIMENS_MEASURED[target.key].nm);
  };
  const track: Track = (target) => ({
    onPointerEnter: (event) => {
      if (event.pointerType === "touch") return;
      setHovered(target);
      follow(target);
    },
    onPointerLeave: () => setHovered(null),
    onFocus: () => {
      setFocused(target);
      setHovered(null);
      follow(target);
    },
    onBlur: () => setFocused(null),
  });
  const pin = (key: SpecimenKey) => {
    const target: Target = { part: "specimen", key };
    const release = pinned?.part === "specimen" && pinned.key === key;
    setPinned(release ? null : target);
    setHovered(null);
    setFocused(null);
    if (!release) setLength(SPECIMENS_MEASURED[key].nm);
  };
  const read = (nm: number, how: "hover" | "hold" | "key") => {
    const axis: Target = { part: "axis" };
    setLength(nm);
    setHovered(how === "key" ? null : axis);
    if (how === "key") setFocused(axis);
    if (how === "hold") setPinned(axis);
  };
  const goToMethod = (tier: SpecimenTier) => {
    const row = rootRef.current?.querySelector(`#scale-${tier}`);
    row?.querySelector("a")?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "start" });
  };

  const active = hovered ?? focused ?? pinned;
  const specimen = active?.part === "specimen" ? active.key : undefined;
  const nm = specimen ? SPECIMENS_MEASURED[specimen].nm : active?.part === "axis" ? length : null;
  const reading: RulerReading = {
    nm,
    length,
    specimen,
    pinned: pinned?.part === "specimen" ? pinned.key : undefined,
    lit: methods
      .filter(({ tier, range: [low, high] }) =>
        nm === null ? active?.part === "method" && active.tier === tier : low <= nm && nm <= high,
      )
      .map(({ tier }) => tier),
  };
  const boxes = measured ? [{ box: measured, className: undefined }] : SERVER_BOXES;

  return (
    <div ref={rootRef} className="border-b border-border">
      {boxes.map(({ box, className }, i) => (
        <ScaleRuler
          key={i}
          box={box}
          className={className}
          lang={lang}
          methods={methods}
          reading={reading}
          track={track}
          onPin={pin}
          onRead={read}
          onRelease={() => {
            setPinned(null);
            setHovered(null);
            setFocused(null);
          }}
          onGoToMethod={goToMethod}
        />
      ))}
      {methods.map((method, i) => (
        <ScaleMethodRow
          key={method.tier}
          method={method}
          lang={lang}
          learnMore={learnMore}
          boxes={boxes}
          reading={reading}
          track={track}
          last={i === methods.length - 1}
          revealDelay={`${i * 0.1}s`}
        />
      ))}
    </div>
  );
}
