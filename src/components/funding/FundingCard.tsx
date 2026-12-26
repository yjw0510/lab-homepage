import { plainDashes } from "@/lib/utils";
import type { FundingGrant } from "../../../data/funding";

const ROLE: Record<FundingGrant["role"], Record<"en" | "ko", string>> = {
  PI: { en: "Principal Investigator", ko: "연구책임자" },
  "Co-PI": { en: "Co-Principal Investigator", ko: "공동연구책임자" },
  "Co-I": { en: "Co-Investigator", ko: "공동연구자" },
  Participant: { en: "Participating Researcher", ko: "참여연구자" },
};

/** A grant: its name, the part of the PI in it, and its period. The agency has a line where the name of
 *  the grant does not already begin with it. */
export function FundingCard({
  grant,
  lang,
  heading: Heading,
}: {
  grant: FundingGrant;
  lang: string;
  heading: "h2" | "h3";
}) {
  const ko = lang === "ko";
  const title = (ko && grant.titleKo) || grant.title;
  const agency = (ko && grant.agencyKo) || grant.agency;
  const period = (ko && grant.periodKo) || grant.period;

  return (
    <section>
      <Heading className="text-entry">{title}</Heading>
      {!title.startsWith(agency) && <p className="mt-1">{agency}</p>}
      <p className="mt-1">
        {[ROLE[grant.role][ko ? "ko" : "en"], grant.amount, plainDashes(period)].filter(Boolean).join(", ")}
      </p>
      {grant.description && <p className="mt-2">{grant.description}</p>}
    </section>
  );
}
