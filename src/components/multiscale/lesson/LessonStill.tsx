import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/basePath";
import type { LevelId } from "../scrollState";
import { LESSON_DATA } from "./lessons";
import type { LessonText } from "./types";

const WORDS = {
  ko: { repeat: "반복 계산", failed: "3D 그림을 불러오지 못했습니다.", again: "다시 불러오기" },
  en: { repeat: "Iterate", failed: "The 3D view did not load.", again: "Load again" },
};
const REPEAT = 4;
const LAST = 5;
/** The step the repeat goes back to, counted from 0: `loop` in each scene. */
const LOOP_START: Record<LevelId, number> = { dft: 0, mlff: 1, allatom: 1, meso: 2 };

const html = (value: string) => ({ __html: value });

/** The kit's row of steps: the same boxes, the same arrows, in the same places. */
function Steps({
  tier,
  text,
  seat,
  repeat,
  onVisit,
}: {
  tier: LevelId;
  text: LessonText;
  seat: number;
  repeat: string;
  onVisit: (seat: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [[line, heads], setArrows] = useState(["", ""]);
  const from = LOOP_START[tier];

  // As `arrows` in port/kit.js. Before the first paint, so the row does not change when the kit's
  // own takes its place.
  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    const measure = () => {
      const left = row.getBoundingClientRect().left;
      const dots = [...row.querySelectorAll("li i")].map((dot) => dot.getBoundingClientRect());
      const r = dots[0].width / 2;
      if (!r) return;
      const c = dots.map((dot) => dot.left - left + r);
      const [a, b] = [c[from], c[REPEAT - 1]];
      let d = `M${b} -5V-12a10 10 0 0 0-10-10H${a + 10}a10 10 0 0 0-10 10V-5`;
      let h = `M${a - 5} -11l5 6 5-6`;
      for (let i = 0; i < REPEAT; i += 1) {
        d += `M${c[i] + r + 8} ${r}H${c[i + 1] - r - 8}`;
        h += `M${c[i + 1] - r - 14} ${r - 5}l6 5-6 5`;
      }
      setArrows([d, h]);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [from]);

  return (
    <div className="steps" ref={ref}>
      <ol>
        {text.steps.map(({ tab }, i) => {
          const own = i === REPEAT ? LAST : i;
          return (
            <li key={tab} className={own === seat ? "on" : undefined}>
              <button
                type="button"
                aria-label={`${i + 1}. ${tab}`}
                aria-current={own === seat ? "step" : undefined}
                onClick={() => onVisit(own)}
              >
                <i>{i < REPEAT ? i + 1 : ""}</i>
                <span>{tab}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className={seat === REPEAT ? "again on" : "again"}
        style={{ "--again": `${(from + REPEAT) * 10}%` } as CSSProperties}
        aria-current={seat === REPEAT ? "step" : undefined}
        onClick={() => onVisit(REPEAT)}
      >
        <svg viewBox="0 0 18 18" aria-hidden="true">
          <path
            d="M4.2 6.2A6 6 0 1 1 3 10M4 2.4v4h4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{repeat}</span>
      </button>
      <svg aria-hidden="true">
        <path d={line} />
        <path d={heads} />
      </svg>
    </div>
  );
}

/** The lesson without its 3D stage, in the boxes and classes the kit draws. The server sends this and
 *  the reader has it while the stage loads, with nothing on the stage. Where the stage cannot be drawn
 *  it stays, with a still picture of each step. Its seats are the kit's: steps 1 to 4, the repeat,
 *  then step 5. */
export function LessonStill({
  tier,
  lang,
  text,
  seat,
  onVisit,
  waiting,
  onRetry,
}: {
  tier: LevelId;
  lang: "en" | "ko";
  text: LessonText;
  seat: number;
  onVisit: (seat: number) => void;
  /** The stage is on its way. Otherwise this is all the reader gets. */
  waiting: boolean;
  /** Given when the stage did not arrive. */
  onRetry?: () => void;
}) {
  const word = WORDS[lang];
  const notes = [...text.steps.slice(0, REPEAT), text.repeat, text.steps[REPEAT]];
  const steps = <Steps tier={tier} text={text} seat={seat} repeat={word.repeat} onVisit={onVisit} />;
  /* Holds the place of the playback bar. */
  const bar = <div className="bar" aria-hidden="true" />;
  return (
    <div className={waiting ? "lesson lesson-still" : "lesson lesson-still lesson-flat"}>
      <div className="board">
        <div className="stage">
          {!waiting && (
            <div className="lesson-picture">
              {(["", "-dark"] as const).map((mode) => (
                // eslint-disable-next-line @next/next/no-img-element -- drawn at the size of the stage, which no `sizes` value describes
                <img
                  key={mode}
                  src={withBasePath(`/lesson/${LESSON_DATA[tier]}/still-${seat + 1}${mode}.webp`)}
                  alt=""
                  loading="lazy"
                  className={mode ? "hidden dark:block" : "dark:hidden"}
                />
              ))}
            </div>
          )}
          {onRetry && (
            <p className="fail" role="alert">
              {word.failed}
              <button type="button" onClick={onRetry}>{word.again}</button>
            </p>
          )}
          {/* Beside the stage the steps stand with the text, above it they stand on the stage. */}
          {bar}
          {steps}
        </div>
        <aside>
          <h1>{text.title}</h1>
          <p className="lead" dangerouslySetInnerHTML={html(text.lead)} />
          {steps}
          <div className="detail">
            {bar}
            {notes.map((note, i) => (
              <section key={note.title} className={i === seat ? "on" : undefined}>
                <h2>{note.title}</h2>
                <p dangerouslySetInnerHTML={html(note.text)} />
                <div className="eq" dangerouslySetInnerHTML={html(note.math)} />
              </section>
            ))}
          </div>
        </aside>
        {waiting && <div className="curve" />}
      </div>
    </div>
  );
}
