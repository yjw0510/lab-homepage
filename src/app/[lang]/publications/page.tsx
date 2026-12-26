import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicationList } from "@/components/publications/PublicationList";
import { ManuscriptList } from "@/components/publications/ManuscriptList";
import { manuscripts } from "../../../../data/manuscripts";
import { getAllPublications } from "@/lib/publications";
import {
  AB_INITIO_LABEL,
  getAllTopics,
  getLabelIdsForPublication,
  getLabelName,
  OTHER_LABEL,
} from "@/lib/topics";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: dict.publications.title,
    description: dict.publications.subtitle,
  };
}

export default async function PublicationsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const publications = getAllPublications();

  // Papers are picked by research topic, in the order of the Research Topics page. The ab initio papers
  // and the papers of no topic have a label each.
  const topicsBySlug = Object.fromEntries(
    publications.map((p) => [p.slug, getLabelIdsForPublication(p)]),
  );
  const topics = [...getAllTopics().map((t) => t.id), AB_INITIO_LABEL, OTHER_LABEL]
    .filter((id) => publications.some((p) => topicsBySlug[p.slug].includes(id)))
    .map((id) => ({ id, label: getLabelName(id, lang, dict.publications) }));

  return (
    <PublicationList
      publications={publications}
      topics={topics}
      topicsBySlug={topicsBySlug}
      lang={lang}
      labels={{
        title: dict.publications.title,
        filterByTag: dict.publications.filterByTag,
        allTags: dict.publications.allTags,
        readPaper: dict.publications.readPaper,
      }}
    >
      <ManuscriptList manuscripts={manuscripts} lang={lang} labels={dict.publications.manuscripts} />
    </PublicationList>
  );
}
