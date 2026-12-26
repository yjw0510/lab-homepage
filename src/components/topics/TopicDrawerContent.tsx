"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { renderMarkdownBody } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import type { PublicationSummary } from "@/types/publication";
import type { ResearchTopic, TopicPapers } from "@/types/topic";
import { keepPanelScroll } from "./openTopic";
import { TopicPaperList } from "./TopicPaperList";
import { TopicPicture } from "./TopicPicture";
import { TopicStage } from "./stage/TopicStage";

interface Props {
  topic: ResearchTopic;
  topics: ResearchTopic[];
  publications: PublicationSummary[];
  topicPapers: TopicPapers;
  lang: string;
  onClose: () => void;
  onTopicSwitch: (id: string) => void;
}

/** A topic opened: its scenes over the whole window, its text and papers below them, and all topics
 *  as the spines of a shelf. */
export function TopicDrawerContent(props: Props) {
  const { topic, lang, onClose } = props;
  const ko = lang === "ko";
  const reducedMotion = useReducedMotion();
  return (
    <div className="flex h-full flex-col xl:flex-row-reverse">
      <div className="flex shrink-0">
        <Spines {...props} />
        <CloseButton ko={ko} onClose={onClose} className="xl:hidden" />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {/* The scroll box is replaced together with its topic, so every topic starts at the top. */}
        <motion.div
          key={topic.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.18 }}
          className="min-h-0 min-w-0 grow overflow-y-auto"
          data-panel-scroll
          // Before the link acts: afterwards the history entry is no longer the panel's.
          onClickCapture={(event) => {
            if ((event.target as Element).closest("a")) keepPanelScroll(event.currentTarget.scrollTop);
          }}
        >
          {/* The name of the topic shows under the scenes, so there is more to scroll to. */}
          <div className="relative h-[calc(100dvh-3rem-clamp(1rem,31dvh-12rem,4.5rem))] min-h-[34rem] xl:h-[calc(100dvh-4.5rem)]">
            <TopicStage id={topic.id} lang={lang} />
            <CloseButton ko={ko} onClose={onClose} className="absolute right-3 top-3 z-10 bg-(--topic-ground) text-foreground max-xl:hidden" />
          </div>
          <TopicDetail {...props} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** All topics, the open one widest: a shelf of spines at the right edge, a row at the top of a
 *  narrow window. */
function Spines({ topic, topics, lang, onTopicSwitch }: Props) {
  const ko = lang === "ko";
  return (
    <nav aria-label={ko ? "연구 주제 목록" : "List of research topics"} className="grow">
      <ul className="flex h-12 gap-px xl:h-full">
        {topics.map((t) => {
          const open = t.id === topic.id;
          const name = ko ? t.shortKo : t.short;
          return (
            <li key={t.id} className={cn("min-w-0 basis-0 xl:basis-auto", open ? "grow-[1.8]" : "grow")}>
              <button
                type="button"
                aria-current={open ? "true" : undefined}
                aria-label={name}
                onClick={() => onTopicSwitch(t.id)}
                className="group/spine relative block h-full w-full cursor-pointer overflow-hidden text-foreground focus-visible:z-10 focus-visible:-outline-offset-4 xl:w-8"
              >
                <TopicPicture id={t.id} sizes="(min-width: 1280px) 160vh, 100vw" eager className="absolute inset-0 h-full w-full object-cover" />
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-0 bg-(--topic-ground) transition-opacity",
                    open ? "opacity-0" : "opacity-60 group-hover/spine:opacity-30",
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-0 top-5 hidden items-center justify-start whitespace-nowrap text-[15px] font-[600] tracking-normal [writing-mode:vertical-rl] xl:flex",
                    "text-shadow-[0_0_5px_var(--topic-ground),0_0_5px_var(--topic-ground)]",
                  )}
                >
                  {name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function CloseButton({ ko, onClose, className }: { ko: boolean; onClose: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className={cn(
        "flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground",
        className,
      )}
      aria-label={ko ? "닫기" : "Close"}
    >
      <X className="h-5 w-5" strokeWidth={1.75} />
    </button>
  );
}

function TopicName({ title }: { title: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // A reader who switches topics loses the button they pressed, so each topic takes the focus.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  return (
    <h2
      ref={headingRef}
      tabIndex={-1}
      className="type-heading flex h-18 items-center break-keep text-[1.375rem] leading-7 text-foreground outline-none! xl:text-[1.625rem]"
    >
      {title}
    </h2>
  );
}

function TopicDetail({
  topic,
  topics,
  publications,
  topicPapers,
  lang,
  onTopicSwitch,
}: Props) {
  const ko = lang === "ko";
  const papers = publications.filter((p) => topicPapers.slugs[topic.id].includes(p.slug));

  return (
    <div className="px-6 pb-16 max-md:px-5 xl:px-10">
      <TopicName title={ko ? topic.titleKo : topic.title} />
      <div className="gap-x-16 xl:grid xl:grid-cols-2">
        <div className="max-w-prose text-[17px] leading-7">
          {renderMarkdownBody(ko ? topic.descriptionKo : topic.description, lang)}
        </div>

        {papers.length > 0 && (
          <div className="max-xl:mt-10">
            <h3 className="text-entry mb-4">{ko ? "관련 논문" : "Publications"}</h3>
            <TopicPaperList
              papers={papers}
              lang={lang}
              renderTopics={(slug) => {
                // The panel's own topic is its heading.
                const others = topics.filter(
                  (t) => t.id !== topic.id && topicPapers.topicIds[slug].includes(t.id),
                );
                if (!others.length) return null;
                return (
                  <p className="flex flex-wrap gap-x-4">
                    {others.map((t) => (
                      <button key={t.id} type="button" onClick={() => onTopicSwitch(t.id)} className="link min-h-11 cursor-pointer text-left">
                        {ko ? t.titleKo : t.title}
                      </button>
                    ))}
                  </p>
                );
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
