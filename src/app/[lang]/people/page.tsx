import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MemberGrid } from "@/components/people/MemberGrid";
import { PIProfile } from "@/components/people/PIProfile";
import { RecordList } from "@/components/people/RecordList";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { plainDashes } from "@/lib/utils";
import { pi, members } from "../../../../data/people";
import { education, experience, awards, professional } from "../../../../data/cv";
import { getDictionary, hasLocale } from "../dictionaries";
import type { Locale } from "../dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  const [bio, background] = lang === "ko" ? [pi.bioKo, pi.backgroundKo] : [pi.bio, pi.background];
  // Who the PI is, and the career that the page shows as lists.
  const description = `${bio?.match(/^.*?\.(?=\s)/)?.[0] ?? dict.people.subtitle} ${background ?? ""}`.trim();
  return { title: dict.people.title, description };
}

export default async function PeoplePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const loc = lang as Locale;
  // The first position in data/cv.ts is the present one, which stands under the name.
  const [present, ...earlier] = experience[loc];

  return (
    <PageContainer>
      <PageHeader title={dict.people.title} />

      {/* From 1024px four blocks in two rows: the text beside the career, and the short lists below. */}
      <div className="mt-8 grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <PIProfile person={pi} period={plainDashes(present.period)} lang={lang} />
        <div className="space-y-8">
          <RecordList
            title={dict.cv.experience}
            entries={earlier.map(({ role, period, institution, department, detail }) => ({
              name: role,
              period: plainDashes(period),
              lines: [institution, department, detail].filter((line) => line !== undefined),
            }))}
          />
          <RecordList
            title={dict.cv.education}
            entries={education[loc].map(({ degree, period, institution, detail }) => ({
              name: degree,
              period: plainDashes(period),
              lines: [institution, detail].filter((line) => line !== undefined),
            }))}
          />
        </div>
        <RecordList
          title={dict.cv.awards}
          entries={awards[loc].map(({ title, detail }) => ({ name: title, period: detail, lines: [] }))}
        />
        <section className="text-body text-foreground">
          <h3 className="text-entry">{dict.cv.professional}</h3>
          <ul className="mt-2">
            {professional[loc].map((society) => (
              <li key={society}>{society}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-16 text-body text-foreground">
        {members.length > 0 ? (
          <>
            <h2 className="text-section">{dict.people.labMembers}</h2>
            <div className="mt-6">
              <MemberGrid members={members} lang={lang} />
            </div>
          </>
        ) : (
          <>
            <h2 className="text-section">
              <Link href={`/${lang}/contact`} className="link">
                {dict.people.joinLink}
              </Link>
            </h2>
            <p className="mt-2">{dict.people.noMembers}</p>
          </>
        )}
      </section>
    </PageContainer>
  );
}
