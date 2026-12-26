"use client";

import { usePathname } from "next/navigation";
import { siteConfig } from "../../../data/site-config";
import { PageContainer } from "@/components/ui/PageContainer";

/** Which lab this is and how to write to it, wherever the reader stops reading. A page that already
 *  shows one of the two leaves it out: the home page opens with the name, the page of the people has
 *  the address under the profile, and the contact page has everything. */
export function Footer({ lang, name }: { lang: string; name: string }) {
  const page = usePathname().split("/")[2] || "home";
  const { building, buildingKo } = siteConfig.location;
  const room =
    lang === "ko" ? `${siteConfig.universityKo} ${buildingKo}` : `${building}, ${siteConfig.university}`;

  return (
    <footer>
      <PageContainer className="pt-16 pb-8 md:pt-24">
        {page !== "contact" && (
          <>
            {page !== "home" && <p className="text-entry text-foreground">{name}</p>}
            <p className="flex flex-wrap items-center gap-x-6 text-body text-foreground">
              {room}
              {page !== "people" && (
                <a href={`mailto:${siteConfig.email}`} className="link inline-flex min-h-11 items-center">
                  {siteConfig.email}
                </a>
              )}
            </p>
          </>
        )}
      </PageContainer>
    </footer>
  );
}
