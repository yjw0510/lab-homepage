import Link from "next/link";
import { LEVELS, type LevelId } from "../scrollState";
import { LESSON_NAME } from "./lessons";

export function LessonTabs({ tier, lang }: { tier: LevelId; lang: "en" | "ko" }) {
  return (
    <nav className="lesson-tabs" aria-label={lang === "ko" ? "계산 방법" : "Methods"}>
      {LEVELS.map(({ id }) => (
        <Link key={id} href={`/${lang}/multiscale/${id}`} aria-current={id === tier ? "page" : undefined}>
          <span>{LESSON_NAME[id][lang]}</span>
        </Link>
      ))}
    </nav>
  );
}
