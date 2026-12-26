"use client";

import { useState } from "react";
import type { PublicationSummary } from "@/types/publication";
import type { ResearchTopic, TopicPapers } from "@/types/topic";
import { closeTopic, openTopic, switchTopic, useTopicInAddress } from "./openTopic";
import { TopicDrawer } from "./TopicDrawer";
import { TopicStrips } from "./TopicStrips";

interface Props {
  /** The sentence over the strips, one part for each pair of topics. */
  headline: string;
  topics: ResearchTopic[];
  /** Newest first. */
  publications: PublicationSummary[];
  topicPapers: TopicPapers;
  lang: string;
}

export function TopicsPageClient({ headline, topics, publications, topicPapers, lang }: Props) {
  const topicInAddress = useTopicInAddress();
  const openTopicId = topics.some((t) => t.id === topicInAddress) ? topicInAddress : null;
  const [from, setFrom] = useState<DOMRect | null>(null);

  return (
    <>
      <TopicStrips
        headline={headline}
        topics={topics}
        lang={lang}
        paused={openTopicId !== null}
        onTopicClick={(id, strip) => {
          setFrom(strip);
          openTopic(id);
        }}
      />
      <TopicDrawer
        topicId={openTopicId}
        topics={topics}
        publications={publications}
        topicPapers={topicPapers}
        lang={lang}
        from={from}
        onClose={closeTopic}
        onTopicSwitch={switchTopic}
      />
    </>
  );
}
