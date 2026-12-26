"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { withBasePath } from "@/lib/basePath";
import { useTheme } from "@/providers/ThemeProvider";
import { LESSON_DATA } from "../lesson/lessons";
import { ready } from "../lesson/port/overview/ready.js";
import type { LevelId } from "../scrollState";
import "./overview.css";

export interface OverviewItem {
  tier: LevelId;
  name: string;
  /** Path of the method's page, without the base path. */
  path: string;
}

interface Overview {
  /** `null` until the figure is ported. */
  mount:
    | ((
        root: HTMLElement,
        options: { base: string; dark: boolean; still: boolean; items: { name: string; href: string }[] },
      ) => Promise<{ dispose(): void }> | { dispose(): void })
    | null;
}

/** A reader who asked the browser to save data gets the still. */
const savesData = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** The four calculations side by side in one looping figure. It draws the names of the methods
 *  itself, as links. The page carries the same names over still pictures, and they stay where the
 *  figure cannot be drawn. Before the pictures are ported there are only the names. */
export function ScaleOverview({ items }: { items: OverviewItem[] }) {
  const dark = useTheme().theme === "dark";
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const hostRef = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let figure: { dispose(): void } | undefined;
    let gone = false;
    const root = document.createElement("div");
    host.append(root);

    const start = async () => {
      try {
        const { mount } = (await import("../lesson/port/overview/overview.js")) as unknown as Overview;
        if (!mount || gone) return;
        figure = await mount(root, {
          base: withBasePath("/lesson/overview/"),
          dark,
          still: reducedMotion || savesData(),
          items: items.map(({ name, path }) => ({ name, href: withBasePath(path) })),
        });
        if (gone) figure.dispose();
        else setDrawn(true);
      } catch {
        root.remove();
      }
    };
    // No margin: on the home page the figure begins where the first screen ends, and that screen's
    // video should not share the network with this one before the reader scrolls.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void start();
    });
    observer.observe(host);

    // The figure's own links go through the router like every other link on the site.
    const follow = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href = (event.target as Element).closest("a")?.getAttribute("href");
      const item = items.find(({ path }) => withBasePath(path) === href);
      if (!item) return;
      event.preventDefault();
      router.push(item.path);
    };
    host.addEventListener("click", follow);

    return () => {
      gone = true;
      observer.disconnect();
      host.removeEventListener("click", follow);
      figure?.dispose();
      root.remove();
      setDrawn(false);
    };
  }, [items, dark, reducedMotion, router]);

  return (
    <div className="overview">
      {!drawn && (ready ? <OverviewStill items={items} /> : <OverviewLinks items={items} />)}
      <div ref={hostRef} className={drawn ? undefined : "overview-wait"} />
    </div>
  );
}

function OverviewStill({ items }: { items: OverviewItem[] }) {
  return (
    <div className="overview-still">
      <ul>
        {items.map(({ tier, name, path }) => (
          <li key={path}>
            <Link href={path}>
              <b>{name}</b>
              {(["light", "dark"] as const).map((mode) => (
                // eslint-disable-next-line @next/next/no-img-element -- the figure loads these same files next
                <img
                  key={mode}
                  src={withBasePath(`/lesson/overview/${LESSON_DATA[tier]}-${mode}-480.avif`)}
                  alt=""
                  width={480}
                  height={480}
                  loading="lazy"
                  className={mode === "dark" ? "hidden dark:block" : "dark:hidden"}
                />
              ))}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OverviewLinks({ items }: { items: OverviewItem[] }) {
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ name, path }) => (
        <li key={path}>
          <Link
            href={path}
            className="type-heading flex min-h-12 items-center text-[17px] text-foreground underline decoration-1 underline-offset-[5px] transition-colors hover:text-primary"
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
