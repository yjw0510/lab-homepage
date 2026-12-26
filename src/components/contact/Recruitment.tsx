import type { ReactNode } from "react";
import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";

/** Links the given words of a text. The words are part of the copy in messages/, and a word that is not
 *  there stops the build instead of losing its link. */
function withLinks(text: string, links: [words: string, href: string][]): ReactNode[] {
  const parts: ReactNode[] = [];
  let rest = text;
  for (const [words, href] of links) {
    const [before, after] = rest.split(words);
    if (after === undefined) throw new Error(`"${words}" is not in "${text}"`);
    parts.push(
      before,
      <Link key={href} href={href} className="link">
        {words}
      </Link>,
    );
    rest = after;
  }
  return [...parts, rest];
}

/** One block for each kind of applicant, so that nobody has to pick their lines out of the others'. What
 *  holds for all of them follows as plain text. */
export function Recruitment({ dict, lang }: { dict: Dictionary; lang: string }) {
  const r = dict.recruitment;
  const ko = lang === "ko";
  const joined = (label: string, status: string) => (ko ? `${label} ${status}` : `${label}, ${status}`);

  return (
    <>
      <section>
        <h2 className="text-entry">{joined(r.msPhdLabel, r.msPhdStatus)}</h2>
        <p className="mt-1.5 max-w-[36rem] [text-wrap:pretty]">
          {withLinks(r.howToApplyText, [
            [ko ? "어떤 연구를 해 보고 싶은지" : "what you would like to study", `/${lang}/research-topics`],
            [ko ? "연구실 논문" : "our papers", `/${lang}/publications`],
          ])}
        </p>
      </section>
      <section>
        <h2 className="text-entry">{joined(r.undergradLabel, r.undergradStatus)}</h2>
        <p className="mt-1.5 max-w-[36rem] [text-wrap:pretty]">{r.undergradApplyText}</p>
      </section>
      <p>
        <span className="font-[600]">{r.fields}</span> {r.fieldsText}
      </p>
      <p>
        <span className="font-[600]">{r.postdocLabel}</span> {r.postdocStatus}
      </p>
    </>
  );
}
