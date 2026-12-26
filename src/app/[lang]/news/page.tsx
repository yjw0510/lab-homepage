import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NewsCard } from "@/components/news/NewsCard";
import { getStories, groupBySubjects } from "@/components/news/stories";
import { SubjectLayer } from "@/components/topics/SubjectLayer";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAllNews } from "@/lib/news";
import { getAllPublications } from "@/lib/publications";
import { getAllTopics, getTopicsForPublication } from "@/lib/topics";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.news.title, description: dict.news.subtitle };
}

export default async function NewsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const stories = getStories({
    news: getAllNews(),
    papers: getAllPublications(),
    subjectsOf: (paper) => getTopicsForPublication(paper).map((topic) => topic.id),
    published: dict.news.published,
    lang,
  });

  // Only the cover of a topic that the story is about stands beside it, and it opens that topic.
  const topicOf = (id: string) => getAllTopics().find((topic) => topic.id === id)!;

  return (
    <div className="with-layers gap-y-14 pt-8 md:pt-10 lg:*:first:-mb-6">
      <PageHeader title={dict.news.title} />
      {stories.length === 0 && <p className="mt-6 text-body text-foreground">{dict.news.noNews}</p>}
      {groupBySubjects(stories).map((group, i) => (
        <section key={group[0].slug} className="contents">
          <div className="space-y-10 max-lg:mt-10" style={{ gridRow: i + 2 }}>
            {group.map((story) => (
              <NewsCard key={story.slug} story={story} lang={lang} />
            ))}
          </div>
          {group[0].subjects.length > 0 && (
            <div className="layers flex flex-col max-lg:mt-4" style={{ gridRow: i + 2 }}>
              {group[0].subjects.map((id) => {
                const { short, shortKo } = topicOf(id);
                return (
                  <Link key={id} href={`/${lang}/research-topics#${id}`} className="layer min-h-24 grow">
                    <SubjectLayer id={id} name={lang === "ko" ? shortKo : short} />
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
