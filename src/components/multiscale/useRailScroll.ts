"use client";

import { useEffect, useRef, useState } from "react";
import type { ScrollState } from "./scrollState";

/** Shorter than one line box on purpose: the cue has to say "this continues" without taking a line
 *  out of the eight the rail policy requires to stay legible. */
const RAIL_FADE = "1rem";

/** Lines of the body that are on screen before any scrolling (DESIGN.md §3a, R1). */
const BODY_LINES = 8;

/** The scroll state of the rail's one scroll container: back to the top on a new step, a mask on
 *  an edge that has more behind it, and the height that keeps eight lines of the body in view. */
export function useRailScroll({
  scrollState,
  lang,
  isStack,
}: {
  scrollState: ScrollState;
  lang: string;
  /** The phone's text runs in the page and does not scroll by itself. */
  isStack: boolean;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const prevStepRef = useRef<string>("");

  useEffect(() => {
    const key = `${scrollState.level}-${scrollState.step}`;
    if (key !== prevStepRef.current && railRef.current) {
      prevStepRef.current = key;
      // This fade is set from JS, so the global reduced-motion rules cannot reach it.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        railRef.current.scrollTop = 0;
        return;
      }
      railRef.current.style.opacity = "0";
      railRef.current.style.transform = "translateY(8px)";
      requestAnimationFrame(() => {
        if (railRef.current) {
          railRef.current.style.transition =
            "opacity var(--dur-med) var(--ease-ledger), transform var(--dur-med) var(--ease-ledger)";
          railRef.current.style.opacity = "1";
          railRef.current.style.transform = "translateY(0)";
        }
      });
      railRef.current.scrollTop = 0;
    }
  }, [scrollState.level, scrollState.step]);

  // With no cue the scroller cuts a line of prose through the middle and the paragraph reads as
  // finished. The signal is a mask rather than a painted gradient, so it carries no colour of its
  // own and is right in both themes, and it is applied only on an edge that really has more behind
  // it: at rest, top and bottom both settled, the rail is left untouched.
  const [railEdges, setRailEdges] = useState({ atTop: true, atBottom: true });
  const [railFloor, setRailFloor] = useState(0);

  useEffect(() => {
    const node = railRef.current;
    if (!node || isStack) return;

    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = node;
      setRailEdges({
        atTop: scrollTop <= 1,
        atBottom: scrollTop + clientHeight >= scrollHeight - 1,
      });
      const prose = node.querySelector<HTMLElement>("[data-rail-role=body] p");
      if (prose) {
        setRailFloor(prose.offsetTop + BODY_LINES * parseFloat(getComputedStyle(prose).lineHeight));
      }
    };

    update();
    node.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      node.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [isStack, lang, scrollState.level, scrollState.step]);

  const settled = isStack || (railEdges.atTop && railEdges.atBottom);
  const railMask = settled
    ? undefined
    : railEdges.atTop
      ? `linear-gradient(to bottom, #000 calc(100% - ${RAIL_FADE}), transparent)`
      : railEdges.atBottom
        ? `linear-gradient(to bottom, transparent, #000 ${RAIL_FADE})`
        : `linear-gradient(to bottom, transparent, #000 ${RAIL_FADE}, #000 calc(100% - ${RAIL_FADE}), transparent)`;
  const railContinues = settled
    ? undefined
    : railEdges.atTop ? "bottom" : railEdges.atBottom ? "top" : "both";

  return { railRef, railMask, railContinues, railFloor: isStack ? 0 : railFloor };
}
