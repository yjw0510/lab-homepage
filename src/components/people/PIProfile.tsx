import ExportedImage from "next-image-export-optimizer";
import { BASE_PATH } from "@/lib/basePath";
import type { Person } from "@/types/person";

/** The present position stands under the name and nowhere else on the page. */
export function PIProfile({ person, period, lang }: { person: Person; period: string; lang: string }) {
  const ko = lang === "ko";
  const [first, second] = ko ? [person.nameKo, person.name] : [person.name, person.nameKo];
  const position = ko
    ? `${person.universityKo} ${person.departmentsKo?.join(", ")} ${person.titleKo}`
    : `${person.title}, ${person.departments?.join(" and ")}, ${person.university}`;
  const link = "link inline-flex min-h-11 items-center";

  return (
    <section className="text-body text-foreground">
      {person.photo && (
        <ExportedImage
          src={person.photo}
          basePath={BASE_PATH}
          alt={first ?? person.name}
          width={192}
          height={256}
          className="float-left mt-1.5 mr-5 mb-4 h-auto w-28 md:mr-8 md:w-48"
          sizes="(max-width: 767px) 112px, 192px"
          priority
          placeholder="blur"
        />
      )}
      {/* The papers carry the name in Latin letters, so both forms are set alike. */}
      <h2 className="text-section">
        <span lang={ko ? "ko" : "en"} className="inline-block">{first}</span>{" "}
        <span lang={ko ? "en" : "ko"} className="inline-block">{second}</span>
      </h2>
      <p className="mt-1 max-md:overflow-hidden [text-wrap:pretty]">
        {position}, <span className="whitespace-nowrap">{period}</span>
      </p>
      <p className="mt-2 flex flex-wrap gap-x-7">
        {person.email && (
          <a href={`mailto:${person.email}`} className={link}>
            {person.email}
          </a>
        )}
        {person.orcid && (
          <a href={`https://orcid.org/${person.orcid}`} target="_blank" rel="noopener noreferrer" className={link}>
            ORCID
          </a>
        )}
        {person.links?.googleScholar && (
          <a href={person.links.googleScholar} target="_blank" rel="noopener noreferrer" className={link}>
            Google Scholar
          </a>
        )}
      </p>
    </section>
  );
}
