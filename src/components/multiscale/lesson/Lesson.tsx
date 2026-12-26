"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { withBasePath } from "@/lib/basePath";
import { useTheme } from "@/providers/ThemeProvider";
import type { LevelId } from "../scrollState";
import { LessonStill } from "./LessonStill";
import { LESSON_DATA, loadKit, loadScene } from "./lessons";
import type { LessonText, MountedLesson } from "./types";
import "./port/page.css";
import "./lesson.css";

/** A browser keeps only a few graphics contexts alive, so none is left to the garbage collector. */
function loseContext(canvas: HTMLCanvasElement | null) {
  const gl = canvas?.getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(gl);
}

/** Asked before three.js and the data are downloaded. */
const hasWebGL2 = () => loseContext(document.createElement("canvas"));

/** The first frame compiles the shaders, which can take a while. The kit asks for it before the
 *  mount resolves, so by the second callback from here it has been drawn. */
const afterFirstFrame = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** One calculation, step by step. The page carries the text and the steps; the whole lesson takes
 *  their place, in the same positions, when its data has arrived. */
export function Lesson({
  tier,
  lang,
  text,
  children,
}: {
  tier: LevelId;
  lang: "en" | "ko";
  text: LessonText;
  /** Drawn on the lesson's own ground, above it. */
  children?: ReactNode;
}) {
  const dark = useTheme().theme === "dark";
  const reducedMotion = useReducedMotion();
  const hostRef = useRef<HTMLDivElement>(null);
  // "flat" is a browser without WebGL 2, where trying again would not help.
  const [state, setState] = useState<"waiting" | "ready" | "failed" | "flat">("waiting");
  const [attempt, setAttempt] = useState(0);
  // Where the reader is. The still and the stage hand it to each other.
  const [seat, setSeat] = useState(0);
  const seatRef = useRef(0);
  // The kit plays from the start. A reader who had stopped it finds it stopped after a remount.
  const stoppedRef = useRef(false);
  const visit = (next: number) => {
    seatRef.current = next;
    setSeat(next);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let lesson: MountedLesson | undefined;
    let gone = false;
    const root = document.createElement("div");
    host.append(root);

    const start = async () => {
      try {
        if (!hasWebGL2()) return setState("flat");
        const [kit, scene] = await Promise.all([loadKit(), loadScene[tier]()]);
        if (gone) return;
        const base = withBasePath(`/lesson/${LESSON_DATA[tier]}/`);
        lesson = await kit.mount(root, { scene, text, base, lang, dark, still: reducedMotion, bail: true });
        if (gone) return lesson.dispose();
        if (seatRef.current) lesson.visit(seatRef.current);
        if (stoppedRef.current) lesson.stop();
        await afterFirstFrame();
        if (!gone) setState("ready");
      } catch {
        loseContext(root.querySelector("canvas"));
        root.remove();
        if (!gone) setState("failed");
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void start();
      },
      { rootMargin: "25% 0px" },
    );
    observer.observe(host);

    // A turn of the wheel scrolls the page. With ctrl held, which is also what a pinch on a
    // trackpad sends, it reaches the stage and zooms.
    const scrollPage = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
    };
    host.addEventListener("wheel", scrollPage, { capture: true, passive: true });

    return () => {
      gone = true;
      observer.disconnect();
      host.removeEventListener("wheel", scrollPage, { capture: true });
      if (lesson) {
        seatRef.current = lesson.state.seat;
        setSeat(lesson.state.seat);
        stoppedRef.current = !lesson.state.moving;
        lesson.dispose();
      }
      root.remove();
      setState("waiting");
    };
  }, [tier, lang, text, dark, reducedMotion, attempt]);

  return (
    <div className="lesson-frame">
      {children}
      <div className="lesson-place">
        {state !== "ready" && (
          <LessonStill
            tier={tier}
            lang={lang}
            text={text}
            seat={seat}
            onVisit={visit}
            waiting={state === "waiting"}
            onRetry={state === "failed" ? () => setAttempt((n) => n + 1) : undefined}
          />
        )}
        <div ref={hostRef} className={state === "ready" ? "lesson-live" : "lesson-wait"} />
      </div>
    </div>
  );
}
