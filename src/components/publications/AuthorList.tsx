import { Fragment } from "react";

const PI_NAME = "Ji Woong Yu";

const ROLE = {
  coFirst: { mark: "\u2020", en: "co-first author", ko: "공동 제1저자" },
  first: { mark: "", en: "first author", ko: "제1저자" },
  coCorresponding: { mark: "*", en: "co-corresponding author", ko: "공동 교신저자" },
  corresponding: { mark: "*", en: "corresponding author", ko: "교신저자" },
};

/** Every author as published. A dagger marks each of several first authors and an asterisk each
 *  corresponding author, as in the CV of the PI. The page of a paper spells the roles out instead, and
 *  a screen reader hears them in both places. */
export function AuthorList({
  authors,
  firstAuthors = [],
  correspondingAuthors = [],
  lang = "en",
  spellOut = false,
}: {
  authors: string[];
  firstAuthors?: string[];
  correspondingAuthors?: string[];
  lang?: string;
  /** Words in place of the marks. */
  spellOut?: boolean;
}) {
  const ko = lang === "ko";
  const rolesOf = (author: string) => [
    ...(firstAuthors.includes(author) ? [ROLE[firstAuthors.length > 1 ? "coFirst" : "first"]] : []),
    ...(correspondingAuthors.includes(author)
      ? [ROLE[correspondingAuthors.length > 1 ? "coCorresponding" : "corresponding"]]
      : []),
  ];

  return (
    <>
      {authors.map((author, i) => {
        const comma = i < authors.length - 1 ? "," : "";
        const roles = rolesOf(author);
        const words = roles.map((role) => role[ko ? "ko" : "en"]).join(ko ? " 겸 " : " and ");
        const marks = roles.map((role) => role.mark).join("");
        // Breaks fall between names, never inside a name or between a name and its marks.
        return (
          <Fragment key={i}>
            <span className="inline-block max-w-full">
              <span lang="en" className={author === PI_NAME ? "font-[600]" : undefined}>
                {author}
                {!spellOut && marks && <span aria-hidden="true">{marks}</span>}
              </span>
              {/* Before the comma, so that a role is heard with its own author. */}
              {!spellOut && words && <span className="sr-only"> ({words})</span>}
              {!(spellOut && words) && comma}
            </span>
            {spellOut && words && (
              <>
                {" "}
                <span className="inline-block max-w-full">
                  ({words}){comma}
                </span>
              </>
            )}
            {comma && " "}
          </Fragment>
        );
      })}
    </>
  );
}
