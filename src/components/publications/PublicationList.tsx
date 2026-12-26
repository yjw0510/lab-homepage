"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicationSummary } from "@/types/publication";
import { formatPaperCount } from "./paperCounts";
import { PublicationCard } from "./PublicationCard";
import { ChosenTopicBar, TopicShelf, type TopicOption } from "./TopicShelf";

export interface PublicationListLabels {
  title: string;
  filterByTag: string;
  allTags: string;
  readPaper: string;
}

interface PublicationListProps {
  publications: PublicationSummary[];
  /** Research topics that hold at least one paper, in the Research Topics page's order. */
  topics: TopicOption[];
  topicsBySlug: Record<string, string[]>;
  lang: string;
  labels: PublicationListLabels;
  /** What follows the full list. A chosen topic leaves it out. */
  children?: ReactNode;
}

/** The address holds the topic, so it lasts through a visit to a paper and can be sent to someone.
 *  The static HTML cannot know the address. It carries the fallback, which lists every paper. */
export function PublicationList(props: PublicationListProps) {
  return (
    <Suspense fallback={<FilteredList {...props} chosen={null} />}>
      <ListAtAddress {...props} />
    </Suspense>
  );
}

function ListAtAddress(props: PublicationListProps) {
  return <FilteredList {...props} chosen={useSearchParams().get("topic")} />;
}

/** Puts the topic into the address as a new entry of the browser history, so that Back returns to the
 *  list as it was. Next.js passes the change on to `useSearchParams`. The entry that is left keeps the
 *  place of the reader. */
function openTopic(topic: string | null) {
  window.history.replaceState({ ...window.history.state, listScroll: window.scrollY }, "");
  const url = new URL(window.location.href);
  if (topic === null) url.searchParams.delete("topic");
  else url.searchParams.set("topic", topic);
  url.hash = "";
  window.history.pushState(null, "", url);
}

/** Back and Forward between two choices put the reader where that list was left. The browser cannot,
 *  because the list has its old length only after it is drawn again. */
function useListScroll(chosen: string | null) {
  const place = useRef<number | null>(null);
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      place.current = event.state?.listScroll ?? null;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useLayoutEffect(() => {
    if (place.current !== null) window.scrollTo(0, place.current);
    place.current = null;
  }, [chosen]);
}

function FilteredList({
  publications,
  topics,
  topicsBySlug,
  lang,
  labels,
  chosen,
  children,
}: PublicationListProps & { chosen: string | null }) {
  const listRef = useRef<HTMLDivElement>(null);
  useListScroll(chosen);
  // An address can name a topic that the list does not have.
  const topic = topics.find((t) => t.id === chosen);
  const papers = topic ? publications.filter((p) => topicsBySlug[p.slug].includes(topic.id)) : publications;

  // The new list is shorter or longer than the old one, so a reader who is already down in it goes back
  // to its beginning.
  const choose = (id: string | null) => {
    if (id === (topic?.id ?? null)) return;
    openTopic(id);
    const list = listRef.current;
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView({ block: "start" });
  };

  const count = formatPaperCount(papers.length, lang);
  const summary =
    lang === "ko" ? `${topic?.label ?? "전체"} 논문 ${count}` : topic ? `${topic.label}, ${count}` : count;

  return (
    // The grid reaches under the footer, whose right side is empty. The topics can then stay in place down
    // to the end of the page, also beside a list of one paper. The page is always a little taller than the
    // window, so a scroll bar that takes up width does not come and go with the length of the list.
    <div className="with-layers pt-8 md:pt-10 lg:-mb-51 lg:min-h-[calc(100svh-3.75rem)] lg:grid-rows-[auto_1fr]" onKeyDown={(event) => event.key === "Escape" && topic && choose(null)}>
      <h1 className="text-page text-foreground">{labels.title}</h1>
      <TopicShelf
        topics={topics}
        selected={topic?.id ?? null}
        onSelect={choose}
        label={labels.filterByTag}
        allLabel={labels.allTags}
      />
      {topic && <ChosenTopicBar name={topic.label} allLabel={labels.allTags} onClear={() => choose(null)} />}
      <p role="status" className="sr-only">
        {summary}
      </p>
      <div ref={listRef} data-papers className="mt-6 scroll-mt-32 space-y-14 lg:scroll-mt-24 lg:pb-52">
        {/* The papers arrive newest year first. */}
        {[...new Set(papers.map((p) => p.year))].map((year) => (
          <section key={year}>
            <h2 className="text-section text-foreground">{year}</h2>
            <div className="mt-6 space-y-7">
              {papers
                .filter((p) => p.year === year)
                .map((pub) => (
                  <PublicationCard key={pub.slug} publication={pub} lang={lang} readPaper={labels.readPaper} />
                ))}
            </div>
          </section>
        ))}
        {!topic && children}
      </div>
    </div>
  );
}
