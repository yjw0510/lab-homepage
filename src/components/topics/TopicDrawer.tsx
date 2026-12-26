"use client";

import { useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { PublicationSummary } from "@/types/publication";
import type { ResearchTopic, TopicPapers } from "@/types/topic";
import { keptPanelScroll } from "./openTopic";
import { TopicDrawerContent } from "./TopicDrawerContent";

interface PanelProps {
  topic: ResearchTopic;
  topics: ResearchTopic[];
  publications: PublicationSummary[];
  topicPapers: TopicPapers;
  lang: string;
  /** The strip that was pressed. The panel grows out of it. */
  from: DOMRect | null;
  onClose: () => void;
  onTopicSwitch: (id: string) => void;
}

/** The panel of a topic, over the whole window. A panel that is open when the page comes back does not
 *  grow again. */
export function TopicDrawer({
  topicId,
  topics,
  ...rest
}: Omit<PanelProps, "topic"> & { topicId: string | null }) {
  const topic = topics.find((t) => t.id === topicId);
  return (
    <AnimatePresence initial={false}>
      {topic && <ModalPanel topic={topic} topics={topics} {...rest} />}
    </AnimatePresence>
  );
}

/** A modal `<dialog>`: the browser puts it above the masthead, keeps the focus inside and hands it
 *  back to the topic that opened the panel. It is mounted from opening to the end of the closing
 *  motion, whichever topics it shows in between. */
function ModalPanel({ topic, topics, publications, topicPapers, lang, from, onClose, onTopicSwitch }: PanelProps) {
  const reducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const page = document.documentElement;
    dialog.showModal();
    dialog.querySelector("[data-panel-scroll]")!.scrollTop = keptPanelScroll();
    // On the root, because its own overflow-x keeps the body's overflow from reaching the
    // viewport. The padding takes the place of the scrollbar, so the page does not shift.
    page.style.paddingRight = `${window.innerWidth - page.clientWidth}px`;
    page.style.overflow = "hidden";
    return () => {
      page.style.overflow = "";
      page.style.paddingRight = "";
      dialog.close();
    };
  }, []);

  const strip = from
    ? `inset(${from.top}px ${window.innerWidth - from.right}px ${window.innerHeight - from.bottom}px ${from.left}px)`
    : "inset(0px 0px 0px 0px)";

  return (
    <dialog
      ref={dialogRef}
      aria-label={lang === "ko" ? topic.titleKo : topic.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // The browser may close the dialog without asking. React closes it once in development too,
      // right before opening it again.
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      className="h-full max-h-none w-full max-w-none overflow-clip bg-transparent text-foreground backdrop:bg-transparent"
    >
      <motion.div
        initial={{ clipPath: strip, opacity: from ? 1 : 0 }}
        animate={{ clipPath: "inset(0px 0px 0px 0px)", opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: reducedMotion ? 0 : 0.2 } }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.6, ease: [0.2, 0.75, 0.2, 1] }}
        className="topic-ground absolute inset-0"
      >
        <TopicDrawerContent
          topic={topic}
          topics={topics}
          publications={publications}
          topicPapers={topicPapers}
          lang={lang}
          onClose={onClose}
          onTopicSwitch={onTopicSwitch}
        />
      </motion.div>
    </dialog>
  );
}
