import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactInfo } from "@/components/contact/ContactInfo";
import { Recruitment } from "@/components/contact/Recruitment";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.contact.title, description: dict.contact.subtitle };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);

  return (
    <PageContainer>
      <PageHeader title={dict.contact.title} />

      {/* Two columns: how to reach the lab, then the two kinds of applicants side by side. */}
      <div className="mt-8 grid gap-x-16 gap-y-10 text-body text-foreground lg:grid-cols-2">
        <ContactInfo dict={dict} lang={lang} />
        <Recruitment dict={dict} lang={lang} />
      </div>
    </PageContainer>
  );
}
