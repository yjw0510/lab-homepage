import Link from "next/link";
import { keepCompounds } from "@/components/publications/keepCompounds";
import { formatDate } from "@/lib/utils";
import type { Story } from "./stories";

/** One story: what happened, a line or two about it, and the day. */
export function NewsCard({ story: { title, link, text, journal, date }, lang }: { story: Story; lang: string }) {
  const name = journal ? keepCompounds(title) : title;
  const [before, after] = text.split("{journal}");
  return (
    <article className="text-body text-foreground">
      <h2 lang={journal ? "en" : undefined} data-bibliographic={journal && true} className="text-entry break-keep">
        {link ? (
          <Link href={`/${lang}${link}`} className="link">
            {name}
          </Link>
        ) : (
          name
        )}
      </h2>
      <p className="mt-1.5 max-w-[36rem] break-keep [text-wrap:pretty]">
        {before}
        {journal && (
          <span lang="en" data-bibliographic>
            {journal}
          </span>
        )}
        {after}
      </p>
      <p>
        <time dateTime={date}>{formatDate(date, lang)}</time>
      </p>
    </article>
  );
}
