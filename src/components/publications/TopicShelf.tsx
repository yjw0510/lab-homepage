import { SubjectLayer } from "@/components/topics/SubjectLayer";
import { OTHER_LABEL } from "@/lib/topics";

export interface TopicOption {
  id: string;
  label: string;
}

/** The chosen name swaps the two colours of the page. Every other name is underlined, as all that can
 *  be pressed. */
const CHOSEN = "bg-foreground px-1.5 py-0.5 -ml-1.5 box-decoration-clone text-background";

/** A choice without a picture. */
const PLAIN =
  "flex h-12 w-full shrink-0 cursor-pointer items-center text-left text-[1.0625rem] font-[600] text-foreground";

/** The research topics as layers, and the one way to pick papers by topic. From 1024px it stays beside
 *  the list, so the choice and the way back to all papers are always in view. */
export function TopicShelf({
  topics,
  selected,
  onSelect,
  label,
  allLabel,
}: {
  topics: TopicOption[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  label: string;
  allLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      data-chosen={selected !== null || undefined}
      className="topic-shelf layers max-lg:mt-6"
    >
      <button
        type="button"
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
        className={`${PLAIN} max-lg:hidden`}
      >
        <span className={selected === null ? CHOSEN : "link"}>{allLabel}</span>
      </button>
      {topics.map(({ id, label: name }) => {
        const nameClass = selected === id ? CHOSEN : "link";
        // The papers of no topic have nothing in common that a picture could show.
        const plain = id === OTHER_LABEL;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            onClick={() => onSelect(id)}
            className={plain ? PLAIN : "layer cursor-pointer"}
          >
            {plain ? <span className={nameClass}>{name}</span> : <SubjectLayer id={id} name={name} nameClass={nameClass} />}
          </button>
        );
      })}
    </div>
  );
}

/** Below 1024px the shelf scrolls away, so a bar under the masthead keeps the choice and the way back. */
export function ChosenTopicBar({ name, allLabel, onClear }: { name: string; allLabel: string; onClear: () => void }) {
  return (
    <div className="sticky top-16 z-10 -mx-6 mt-4 flex min-h-13 items-center justify-between bg-background px-6 text-[1.0625rem] font-[600] text-foreground sm:-mx-8 sm:px-8 lg:hidden [@media(max-height:500px)]:static">
      <span>{name}</span>
      <button type="button" onClick={onClear} className="min-h-12 cursor-pointer">
        <span className="link">{allLabel}</span>
      </button>
    </div>
  );
}
