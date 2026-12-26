import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AuthorList } from "@/components/publications/AuthorList";
import { BackToList } from "@/components/publications/BackToList";
import { keepCompounds } from "@/components/publications/keepCompounds";
import { SubjectLayer } from "@/components/topics/SubjectLayer";
import { PageContainer } from "@/components/ui/PageContainer";
import { getAllPublications, getPublication } from "@/lib/publications";
import { AB_INITIO_LABEL, getLabelIdsForPublication, getTopicsForPublication } from "@/lib/topics";
import { getDictionary, hasLocale } from "../../dictionaries";

// The locale layout generates `lang`, and this runs once for each of them.
export function generateStaticParams() {
  return getAllPublications().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const pub = getPublication(slug);
  if (!pub) {
    return { title: lang === "ko" ? "페이지를 찾을 수 없습니다" : "Page not found" };
  }
  return {
    title: pub.title,
    description: `${pub.authors.join(", ")}. ${pub.journal} (${pub.year})`,
  };
}

export default async function PublicationDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const pub = getPublication(slug);
  if (!pub) notFound();

  const { volume, issue, pages } = dict.publications.details;
  // Beside the paper stands only the cover of a research topic it belongs to, and it opens that topic, as
  // on the news page. The method of the ab initio papers is a link without a picture.
  const topics = getTopicsForPublication(pub);
  const abInitio = getLabelIdsForPublication(pub).includes(AB_INITIO_LABEL);
  // "58권 15호" and "Volume 58, Issue 15".
  const numbered = (name: string, value?: number | string) =>
    value && (lang === "ko" ? `${value}${name}` : `${name} ${value}`);
  const place = [
    pub.journal,
    pub.year,
    [numbered(volume, pub.volume), numbered(issue, pub.issue)].filter(Boolean).join(lang === "ko" ? " " : ", "),
    // Some journals number the article instead of its pages: "eadp9662", "124054".
    pub.pages && (/^\d+\s*[-\u2013]\s*\d+$/.test(pub.pages) ? numbered(pages, pub.pages) : pub.pages),
  ].filter(Boolean);

  return (
    <PageContainer className="pt-4 md:pt-6">
      <BackToList slug={slug} href={`/${lang}/publications`} label={dict.common.backToPublications} />

      <article data-bibliographic className="mt-4 max-w-[48rem] text-body text-foreground">
        <h1 lang="en" className="text-section break-keep">
          {keepCompounds(pub.title)}
        </h1>
        <p className="mt-5">
          <AuthorList
            lang={lang}
            authors={pub.authors}
            firstAuthors={pub.firstAuthors}
            correspondingAuthors={pub.correspondingAuthors}
            spellOut
          />
        </p>
        <p className="mt-5">{place.join(", ")}</p>
        {pub.doi && (
          <a
            href={`https://doi.org/${pub.doi}`}
            target="_blank"
            rel="noopener noreferrer"
            className="link inline-block py-2 [overflow-wrap:anywhere]"
          >
            {dict.publications.readPaper}, DOI {pub.doi.split("/")[0]}/<wbr />
            {pub.doi.split("/").slice(1).join("/")}
          </a>
        )}
      </article>

      {abInitio && (
        <Link
          href={`/${lang}/publications?topic=${AB_INITIO_LABEL}`}
          className="link mt-3 inline-flex min-h-11 items-center text-body text-foreground"
        >
          {dict.publications.abInitio}
        </Link>
      )}
      {topics.length > 0 && (
        <div className="mt-8 max-w-[34rem]">
          {topics.map(({ id, short, shortKo }) => (
            <Link key={id} href={`/${lang}/research-topics#${id}`} className="layer layer-inset h-28">
              <SubjectLayer id={id} name={lang === "ko" ? shortKo : short} />
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
