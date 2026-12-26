"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";
import type { ResearchTopic } from "@/types/topic";
import { TopicPicture } from "./TopicPicture";

/** Which part of a picture stays in a strip: across for the upright strips from 1024px, down for the
 *  flat ones below. */
const CROP: Record<string, [x: number, y: number]> = {
  "self-assembly": [50, 50],
  depletion: [26, 72],
  hydrogel: [48, 45],
  percolation: [51, 60],
  glass: [58, 35],
  "aqueous-solution": [50, 50],
  "reaction-mlff": [47, 66],
  future: [50, 69],
};
/** How long a strip stays wide when nobody touches the page. */
const HOLD = 3600;
const EASE = "duration-700 ease-[cubic-bezier(0.2,0.75,0.2,1)] motion-reduce:transition-none";

/** Widens one strip and narrows the others. */
const widenOnly = (track: HTMLElement, index: number) =>
  track.querySelectorAll<HTMLElement>("[data-topic-id]").forEach((strip, i) => strip.style.setProperty("--w", i === index ? "1" : "0"));

/** Every topic at a glance, under one sentence. From 1024px `--w` tells how wide a strip is, from 0
 *  to 1, and the pointer or the clock sets it. Below, the strips lie flat, tall enough to show their
 *  subject. */
export function TopicStrips({
  headline,
  topics,
  lang,
  paused,
  onTopicClick,
}: {
  headline: string;
  topics: ResearchTopic[];
  lang: string;
  /** A topic is open on top of the strips. */
  paused: boolean;
  onTopicClick: (id: string, from: DOMRect) => void;
}) {
  const ko = lang === "ko";
  const reducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLElement>(null);
  const held = useRef(false);

  // From 1024px the strips take turns until the pointer or the focus picks one.
  useEffect(() => {
    if (paused || reducedMotion) return;
    let index = -1;
    const timer = window.setInterval(() => {
      if (held.current || !window.matchMedia("(min-width: 1024px)").matches) return;
      index = (index + 1) % topics.length;
      widenOnly(trackRef.current!, index);
    }, HOLD);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion, topics.length]);

  const hold = (index: number) => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    held.current = true;
    widenOnly(trackRef.current!, index);
  };
  const release = () => {
    held.current = false;
  };

  return (
    <section ref={trackRef} className="topic-ground max-lg:pb-4 lg:flex lg:h-[calc(100svh-65px)] lg:min-h-[34rem] lg:flex-col">
      <div className="mx-auto w-full max-w-6xl shrink-0 px-6 sm:px-8">
        <h1 className="type-heading break-keep py-6 text-[1.5rem] text-foreground sm:text-[1.75rem] lg:py-7 lg:text-[clamp(1.625rem,2.2vw,2.25rem)]">
          {headline}
        </h1>
      </div>
      <div className="sm:max-lg:grid sm:max-lg:grid-cols-2 max-sm:flex max-sm:flex-col lg:flex lg:min-h-0 lg:grow">
        {topics.map((topic, index) => {
          const [x, y] = CROP[topic.id];
          return (
            <button
              key={topic.id}
              type="button"
              data-topic-id={topic.id}
              aria-haspopup="dialog"
              onClick={(e) => onTopicClick(topic.id, e.currentTarget.getBoundingClientRect())}
              onPointerEnter={(e) => e.pointerType !== "touch" && hold(index)}
              onPointerLeave={release}
              onFocus={() => hold(index)}
              onBlur={release}
              className={cn(
                "relative min-w-0 cursor-pointer overflow-hidden text-left text-foreground lg:[flex:calc(1+2.4*var(--w,0))_1_0%] focus-visible:z-10 focus-visible:-outline-offset-4 lg:transition-[flex-grow]",
                EASE,
              )}
              style={{ "--x": `${x}%`, "--y": `${y}%` } as React.CSSProperties}
            >
              <TopicPicture
                id={topic.id}
                sizes="(min-width: 1024px) 80vh, 100vw"
                eager
                className={cn(
                  "absolute inset-x-0 top-0 h-[10.5rem] w-full object-cover sm:h-[15rem] mask-t-from-92% max-lg:mask-b-from-65% lg:h-full lg:mask-x-from-90% lg:mask-x-to-100% max-lg:[object-position:50%_var(--y)] lg:[object-position:calc(var(--x)+(50%-var(--x))*var(--w,0))_50%] lg:transition-[object-position]",
                  EASE,
                )}
              />
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-(--topic-ground) from-15% to-transparent max-lg:hidden" />
              <span className="relative block px-6 pt-[8.5rem] pb-2 sm:pt-[13rem] lg:absolute lg:inset-x-0 lg:bottom-0 lg:py-0 lg:pr-0 lg:pb-5 lg:pl-3">
                <span className={cn("block break-keep text-[1.1875rem] font-[700] leading-snug tracking-[-0.02em] lg:text-[clamp(1.0625rem,1.3vw,1.625rem)]", ko && "xl:whitespace-nowrap")}>
                  {ko ? topic.shortKo : topic.short}
                </span>
                <span
                  className={cn(
                    "block overflow-hidden text-[1.0625rem] leading-[1.45] lg:max-h-[calc(7.7em*var(--w,0))] lg:opacity-[calc(var(--w,0)*var(--w,0))] lg:w-[min(26vw,27rem)] lg:text-[clamp(1.0625rem,1.25vw,1.5rem)] lg:transition-[max-height,opacity]",
                    EASE,
                  )}
                >
                  <span className="block break-keep pt-[0.15em] [text-wrap:pretty]">
                    {ko ? topic.introKo : topic.intro}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
