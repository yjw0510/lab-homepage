import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllMultiscaleAreas, getMultiscaleArea } from "@/lib/multiscale";
import { Lesson } from "@/components/multiscale/lesson/Lesson";
import { LessonTabs } from "@/components/multiscale/lesson/LessonTabs";
import { LESSON_TEXT } from "@/components/multiscale/lesson/texts";
import { TierSpecimens } from "@/components/renders/TierSpecimens";
import { PageContainer } from "@/components/ui/PageContainer";
import { LEVELS, type LevelId } from "@/components/multiscale/scrollState";
import {
  parseMarkdownSections,
  renderMarkdownBody,
} from "@/lib/markdown";
import { getDictionary, hasLocale, locales } from "../../dictionaries";

// LEVELS already owns the four tier ids; re-declaring them here is how they drift apart.
const isTier = (slug: string): slug is LevelId =>
  LEVELS.some((level) => level.id === slug);

export function generateStaticParams() {
  const areas = getAllMultiscaleAreas();
  return locales.flatMap((lang) =>
    areas.map((area) => ({ lang, slug: area.slug }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const area = getMultiscaleArea(slug);
  if (!area) {
    return { title: lang === "ko" ? "페이지를 찾을 수 없습니다" : "Page not found" };
  }
  const isKorean = lang === "ko";
  return {
    title: isKorean && area.titleKo ? area.titleKo : area.title,
    description: isKorean && area.shortDescriptionKo ? area.shortDescriptionKo : area.shortDescription,
  };
}

export default async function MultiscaleDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!hasLocale(lang) || !isTier(slug)) notFound();

  const area = getMultiscaleArea(slug);
  if (!area) notFound();
  const dict = await getDictionary(lang);

  const rawContent = (lang === "ko" && area.contentKo) ? area.contentKo : (area.content || "");
  const sections = parseMarkdownSections(rawContent);
  const usedTerms = lang === "ko" ? new Set<string>() : undefined;

  return (
    <>
      <Lesson tier={slug} lang={lang} text={LESSON_TEXT[slug][lang]}>
        <LessonTabs tier={slug} lang={lang} />
      </Lesson>

      <PageContainer className="pt-16">
        <h2 className="text-section text-foreground">
          {lang === "ko" && area.titleKo ? area.titleKo : area.title}
        </h2>

        <div className="mt-8 space-y-10">
          {sections.map((section) => {
            // Citation lines are bibliographic records, so they carry no term glosses.
            const isReferences = /^(Related Publications|관련 논문)$/.test(section.title);
            return (
              <section key={section.title}>
                <h3 className="text-entry text-foreground">{section.title}</h3>
                <div className="mt-2 max-w-[42rem] break-keep text-body text-foreground max-md:[&_rt]:hidden">
                  {renderMarkdownBody(
                    section.body,
                    isReferences ? undefined : lang,
                    isReferences ? undefined : usedTerms,
                  )}
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-16">
          <TierSpecimens tier={slug} lang={lang} />
        </div>

        <nav
          className="mt-12 flex flex-wrap justify-between gap-x-6 text-body text-foreground"
          aria-label={lang === "ko" ? "이전 방법과 다음 방법" : "Previous and next methods"}
        >
          {[-1, 1].map((offset) => {
            const id = LEVELS[LEVELS.findIndex((level) => level.id === slug) + offset]?.id;
            const neighbour = id && getMultiscaleArea(id);
            if (!neighbour) return null;
            return (
              <Link
                key={id}
                href={`/${lang}/multiscale/${id}`}
                rel={offset < 0 ? "prev" : "next"}
                className={`link inline-flex min-h-12 items-center ${offset < 0 ? "" : "ml-auto text-right"}`}
              >
                {dict.multiscale[offset < 0 ? "previous" : "next"]}{" "}
                {lang === "ko" && neighbour.titleKo ? neighbour.titleKo : neighbour.title}
              </Link>
            );
          })}
        </nav>
      </PageContainer>
    </>
  );
}
