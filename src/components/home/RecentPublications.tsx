import Link from "next/link";
import { keepCompounds } from "@/components/publications/keepCompounds";
import { PageContainer } from "@/components/ui/PageContainer";
import type { PublicationSummary } from "@/types/publication";

/** What the lab works on now, told by the titles. The authors are on the page of each paper. */
export function RecentPublications({
  publications,
  lang,
  dict,
}: {
  publications: PublicationSummary[];
  lang: string;
  dict: { home: { recentPublications: string; viewAllPublications: string } };
}) {
  if (publications.length === 0) return null;

  return (
    <section>
      <PageContainer className="pt-16 text-body text-foreground">
        <h2 className="text-section">{dict.home.recentPublications}</h2>
        <ul data-bibliographic lang="en" className="mt-8 max-w-[50rem] space-y-8">
          {publications.map((pub) => (
            <li key={pub.slug}>
              <h3 className="text-entry">
                <Link href={`/${lang}/publications/${pub.slug}`} className="link">
                  {keepCompounds(pub.title)}
                </Link>
              </h3>
              <p className="mt-1">
                {pub.journal}, {pub.year}
              </p>
            </li>
          ))}
        </ul>
        <Link href={`/${lang}/publications`} className="link mt-6 inline-flex min-h-12 items-center">
          {dict.home.viewAllPublications}
        </Link>
      </PageContainer>
    </section>
  );
}
