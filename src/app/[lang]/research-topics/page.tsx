import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicsPageClient } from "@/components/topics/TopicsPageClient";
import { getAllPublications } from "@/lib/publications";
import { getAllTopics, getTopicPapers, getTopicsForPublication } from "@/lib/topics";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.topics.title, description: dict.topics.subtitle };
}

export default async function TopicsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const topics = getAllTopics();
  const publications = getAllPublications().filter((p) => getTopicsForPublication(p).length > 0);
  const topicPapers = getTopicPapers(topics, publications);

  return (
    <>
      <TopicsPageClient
        headline={dict.topics.headline}
        topics={topics}
        publications={publications}
        topicPapers={topicPapers}
        lang={lang}
      />
      {/* A topic's text enters the page only when the topic is opened. This copy is for search engines. */}
      <div hidden>
        {topics.map((topic) => (
          <section key={topic.id}>
            <h2>{lang === "ko" ? topic.titleKo : topic.title}</h2>
            <p>{lang === "ko" ? topic.descriptionKo : topic.description}</p>
          </section>
        ))}
      </div>
    </>
  );
}
