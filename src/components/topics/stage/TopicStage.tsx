"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { withBasePath } from "@/lib/basePath";
import { useTheme } from "@/providers/ThemeProvider";
import { TopicPicture, topicPicturePath } from "../TopicPicture";
import { loadStage, type MountedStage } from "./scenes";
import "./port/stage.css";
import "./stage.css";

/** The panel grows out of its strip for this long. The scenes are built after it. */
const OPENING = 650;

/** The topic told in a few moving scenes. The picture of the strip stands in their place until they
 *  are ready, and stays when they cannot be drawn. */
export function TopicStage({ id, lang }: { id: string; lang: string }) {
  const dark = useTheme().theme === "dark";
  const reducedMotion = useReducedMotion();
  const hostRef = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    openedAt.current ||= performance.now();
    const root = document.createElement("div");
    root.style.cssText = "position:absolute;inset:0";
    hostRef.current!.append(root);
    let stage: MountedStage | undefined;
    let gone = false;

    const start = async () => {
      const { mount, scene, text } = await loadStage(id, lang);
      const wait = openedAt.current + OPENING - performance.now();
      if (wait > 0) await new Promise((done) => setTimeout(done, wait));
      if (gone) return;
      const mounting = mount(root, {
        scene,
        text,
        lang,
        dark,
        base: withBasePath(`/topic-stage/${id}/`),
        cover: topicPicturePath(id, 2400, dark),
        still: reducedMotion,
      });
      // The stage has the same picture, sharper. Both are partly transparent, so one replaces the
      // other at once and they are never seen together.
      const cover = root.querySelector<HTMLImageElement>(".cover");
      cover?.decode().then(
        () => !gone && setReady(true),
        () => {},
      );
      stage = await mounting;
      if (gone) stage.dispose();
      else setReady(true);
    };
    start().catch((error) => {
      console.error(error);
      root.remove();
      if (!gone) setReady(false);
    });

    return () => {
      gone = true;
      stage?.dispose();
      root.remove();
      setReady(false);
    };
  }, [id, lang, dark, reducedMotion]);

  return (
    <div className="relative h-full overflow-hidden">
      {!ready && (
        <TopicPicture id={id} sizes="(min-width: 1280px) 160vh, 100vw" eager className="stage-still absolute inset-0 h-full w-full object-cover" />
      )}
      <div ref={hostRef} />
    </div>
  );
}
