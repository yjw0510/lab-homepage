import type { CSSProperties } from "react";
import Link from "next/link";
import { ScaleFigure } from "@/components/figures/ScaleFigure";
import { LINE } from "@/lib/lineWeight";
import { AXIS_START, axisTicks, axisX, barPath, px, tickPath, type Box } from "./scaleAxis";
import { FADE, LEVEL_INK, ReadingLine, type Lang, type RulerReading, type ScaleMethod, type Track } from "./ScaleRuler";

/** Half the height of the large ruler's ticks. They stand on the baseline, and the bar hangs below. */
const TICK = [
  { length: 8, weight: LINE.thin, ink: "var(--foreground)" },
  { length: 6, weight: LINE.thin, ink: "var(--muted-foreground)" },
  { length: 4, weight: LINE.hair, ink: "var(--muted-foreground)" },
];
/** Depth of the bar below the baseline, and of the whole drawing: half a bar's jaw further. */
const BAR = 8;
const DEPTH = BAR + 5;
/** Top of the small ruler's baseline below the row's rule, from `md`. */
const BASELINE = 68;
/** The branch runs 16px left of the entry and turns into the ruler, which ends 16px further left. */
const TURN = 16;

function MiniRuler({
  method: { tier, range },
  box,
  reading,
  className,
}: {
  method: ScaleMethod;
  box: Box;
  reading: RulerReading;
  className?: string;
}) {
  const width = box.stacked ? box.width : box.width / 4 - 2 * TURN;
  // 9 to 10 is the narrowest gap on the axis.
  const ticks = axisTicks(axisX(1, width) - axisX(0.9, width) < 2 ? "sparse" : "whole");
  const [start, end] = range.map((nm) => axisX(nm, width));
  const top = TICK[0].length;
  const lit = reading.lit.includes(tier);
  const { mark } = LEVEL_INK[tier];
  return (
    <svg
      viewBox={`0 ${-top} ${width} ${top + DEPTH}`}
      aria-hidden="true"
      className={`h-auto w-full overflow-visible ${className ?? ""}`}
    >
      <rect width={width} height={LINE.thin} fill="var(--muted-foreground)" />
      {TICK.map(({ length, weight, ink }, grade) => (
        <path
          key={grade}
          d={tickPath(
            ticks.filter((tick) => tick.grade === grade && tick.nm !== AXIS_START),
            width,
            weight,
            0,
            -length,
          )}
          stroke={ink}
          strokeWidth={weight}
        />
      ))}
      <rect y={-top} width={LINE.thin} height={top} fill="var(--primary)" />
      <path data-scale-mini-bar={tier} d={barPath(start, end, BAR, LINE.thin)} fill={mark} />
      <rect
        x={px(start + 1)}
        y={BAR - LINE.bold / 2}
        width={px(end - start - 2)}
        height={LINE.bold}
        fill={mark}
        className={FADE}
        style={{ opacity: lit ? 1 : 0 }}
      />
      <ReadingLine reading={reading} shown={lit && reading.nm !== null} width={width} y={-top} height={top} />
    </svg>
  );
}

/** The line that comes down from the large ruler. A curve turns off into this row's small ruler and
 *  a fainter line goes on to the next row. The nested svg puts the origin on the entry's left edge,
 *  so nothing here depends on the width of the page. */
function Branch({ last }: { last: boolean }) {
  const axis = BASELINE + LINE.thin / 2;
  const fork = axis - TURN;
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 left-0 hidden h-full w-1/4 overflow-visible md:block"
      fill="none"
      strokeWidth={LINE.thin}
    >
      <svg x="100%" overflow="visible">
        <path
          data-scale-branch=""
          d={`M${-TURN} 0V${fork}Q${-TURN} ${axis} ${-2 * TURN} ${axis}`}
          stroke="var(--border-strong)"
        />
        {!last && <line x1={-TURN} x2={-TURN} y1={fork} y2="100%" stroke="var(--border)" />}
      </svg>
    </svg>
  );
}

export function ScaleMethodRow({
  method,
  lang,
  learnMore,
  boxes,
  reading,
  track,
  last,
  revealDelay,
}: {
  method: ScaleMethod;
  lang: Lang;
  learnMore: string;
  /** The measured column, or the widths the server draws for. */
  boxes: { box: Box; className?: string }[];
  reading: RulerReading;
  track: Track;
  last: boolean;
  revealDelay: string;
}) {
  const { tier, title, description, scale } = method;
  const { text, wash } = LEVEL_INK[tier];
  return (
    <div
      id={`scale-${tier}`}
      className="relative flex scroll-mt-20 flex-wrap items-baseline justify-between gap-x-4 border-t border-border py-6 md:grid md:grid-cols-12 md:gap-x-0 lg:grid-rows-[auto_auto_1fr]"
      {...track({ part: "method", tier })}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 hidden w-[calc(25%-1rem)] md:block ${FADE}`}
        style={{ backgroundColor: wash, opacity: reading.lit.includes(tier) ? 1 : 0 }}
      />
      <Branch last={last} />
      <h3 className="type-heading relative text-[16px] text-foreground md:col-span-6 md:col-start-4 md:row-start-1 md:text-[18px] lg:col-span-3 lg:col-start-4 lg:pr-6">
        {title}
      </h3>
      <p
        className="type-mono-meta relative text-[11px] sm:text-[12px] md:col-span-3 md:col-start-1 md:row-start-1"
        style={{ color: text }}
      >
        {scale}
      </p>
      <div
        className="mt-4 w-full md:absolute md:left-0 md:top-(--mini-top) md:mt-0 md:w-[calc(25%-2rem)]"
        style={{ "--mini-top": `${BASELINE - TICK[0].length}px` } as CSSProperties}
      >
        {boxes.map(({ box, className }, i) => (
          <MiniRuler key={i} method={method} box={box} reading={reading} className={className} />
        ))}
      </div>
      <p className="mt-4 w-full max-w-[34rem] break-keep text-sm leading-6 text-muted-foreground [text-wrap:pretty] md:col-span-9 md:col-start-4 md:row-start-2 md:mt-3 lg:col-span-3 lg:col-start-4 lg:pr-6">
        {description}
      </p>
      <Link
        href={`/${lang}/multiscale/${tier}`}
        aria-label={`${title} ${learnMore}`}
        className="inline-flex min-h-11 items-center text-sm text-accent-ink underline decoration-1 underline-offset-[3px] transition-colors after:absolute after:inset-0 after:z-10 hover:text-primary md:col-span-3 md:col-start-10 md:row-start-1 md:min-h-0 md:justify-self-end lg:col-start-4 lg:row-start-3 lg:mt-1 lg:min-h-11 lg:self-start lg:justify-self-start"
      >
        {learnMore}
      </Link>
      <div
        className="multiscale-card-reveal mt-2 w-full md:col-span-9 md:col-start-4 md:row-start-3 md:mt-6 lg:col-span-6 lg:col-start-7 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:self-start"
        style={{ transitionDelay: revealDelay }}
      >
        <ScaleFigure id={tier} lang={lang} />
      </div>
    </div>
  );
}
