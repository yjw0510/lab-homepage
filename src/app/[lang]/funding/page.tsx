import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FundingCard } from "@/components/funding/FundingCard";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { grants } from "../../../../data/funding";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.funding.title };
}

export default async function FundingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  // Each list has a name only where there are two. The period of a grant already says that it runs.
  const lists = [
    { name: dict.funding.active, grants: grants.filter((g) => g.status === "active") },
    { name: dict.funding.completed, grants: grants.filter((g) => g.status === "completed") },
  ].filter((list) => list.grants.length > 0);

  return (
    <PageContainer>
      <PageHeader title={dict.funding.title} />
      <div className="mt-8 space-y-10 text-body text-foreground">
        {lists.length === 0 && <p>{dict.funding.noGrants}</p>}
        {lists.map((list) => (
          <section key={list.name} className="space-y-8">
            {lists.length > 1 && <h2 className="text-section">{list.name}</h2>}
            {list.grants.map((grant) => (
              <FundingCard key={grant.id} grant={grant} lang={lang} heading={lists.length > 1 ? "h3" : "h2"} />
            ))}
          </section>
        ))}
      </div>
    </PageContainer>
  );
}
