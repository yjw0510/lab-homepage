import type { FocusEventHandler, KeyboardEvent, PointerEvent, PointerEventHandler, ReactNode } from "react";
import { withBasePath } from "@/lib/basePath";
import { LINE } from "@/lib/lineWeight";
import { TIER_LABEL, type SpecimenTier } from "@/lib/renderSpecimens";
import { SCALE_SHORT } from "@/components/multiscale/levelChrome";
import {
  AXIS_END,
  AXIS_START,
  axisTicks,
  axisX,
  barPath,
  connectorPath,
  px,
  rulerLayout,
  tickPath,
  type Box,
} from "./scaleAxis";
import { SPECIMEN_BOX, SPECIMENS_MEASURED } from "./scaleSpecimens.generated";

export type Lang = "ko" | "en";
export type SpecimenKey = keyof typeof SPECIMENS_MEASURED;

export interface ScaleMethod {
  tier: SpecimenTier;
  title: string;
  description: string;
  /** The range as the front matter words it. */
  scale: string;
  /** The same range in nm. */
  range: [low: number, high: number];
}

/** A part of the instrument that the reader points at or focuses. */
export type Target =
  | { part: "specimen"; key: SpecimenKey }
  | { part: "axis" }
  | { part: "method"; tier: SpecimenTier };

export type Track = (target: Target) => {
  onPointerEnter: PointerEventHandler;
  onPointerLeave: PointerEventHandler;
  onFocus: FocusEventHandler;
  onBlur: FocusEventHandler;
};

const SPECIMEN_NAMES: Record<SpecimenKey, Record<Lang, { name: string; short: string; what: string }>> = {
  co: {
    ko: {
      name: "카페인의 C=O 결합",
      short: "C=O 결합",
      what: "카페인에서 이중 결합을 이룬 탄소와 산소의 핵 사이 거리",
    },
    en: { name: "C=O bond in caffeine", short: "C=O bond", what: "Distance between the carbon and oxygen nuclei in a double bond of caffeine" },
  },
  caffeine: {
    ko: { name: "카페인의 길이", short: "카페인", what: "카페인에서 가장 먼 두 원자 사이의 거리" },
    en: { name: "Length of caffeine", short: "Caffeine", what: "Distance between the two atoms farthest apart in caffeine" },
  },
  duplex: {
    ko: {
      name: "DNA 이중 나선의 길이",
      short: "DNA 이중 나선",
      what: "DNA 이중 나선의 양 끝에 있는 염기쌍 사이의 거리",
    },
    en: { name: "Length of a DNA double helix", short: "DNA helix", what: "Distance between the base pairs at the two ends of a DNA double helix" },
  },
  melt: {
    ko: { name: "녹은 고분자를 계산한 상자의 한 변", short: "녹은 고분자", what: "녹은 고분자 사슬들을 넣고 계산한 상자의 한 변" },
    en: { name: "Edge of the simulated box of melted polymer", short: "Melted polymer", what: "Edge of the box that holds the simulated chains of a melted polymer" },
  },
};
const SPECIMEN_KEYS = Object.keys(SPECIMENS_MEASURED) as SpecimenKey[];

/** Marks take the level ink. Labels take the text grade, because a lit bar puts its wash behind
 *  them (DESIGN.md §1). */
export const LEVEL_INK: Record<SpecimenTier, { mark: string; text: string; wash: string }> = {
  dft: { mark: "var(--lv-dft)", text: "var(--lv-dft-text)", wash: "var(--lv-dft-wash)" },
  mlff: { mark: "var(--lv-mlff)", text: "var(--lv-mlff-text)", wash: "var(--lv-mlff-wash)" },
  allatom: { mark: "var(--lv-aa)", text: "var(--lv-aa)", wash: "var(--lv-aa-wash)" },
  meso: { mark: "var(--lv-meso)", text: "var(--lv-meso)", wash: "var(--lv-meso-wash)" },
};
const INK = "var(--foreground)";
const SUB = "var(--muted-foreground)";
const RULE = "var(--border-strong)";
const SIGNAL = "var(--primary)";

/** Length, width and colour of a tick by grade. The large ruler hangs its ticks below the axis,
 *  because the specimens point at it from above. */
const TICK = [
  { length: 16, weight: LINE.strong, ink: INK },
  { length: 12, weight: LINE.thin, ink: SUB },
  { length: 8, weight: LINE.hair, ink: SUB },
  { length: 4, weight: LINE.hair, ink: RULE },
] as const;

const DECADE_LABELS = [
  [0.1, "0.1 nm"],
  [1, "1 nm"],
  [10, "10 nm"],
  [100, "100 nm"],
  [1000, "1 µm"],
] as const;

export const FADE =
  "transition-opacity duration-[var(--dur-fast)] ease-ledger motion-reduce:transition-none";

export function formatLength(nm: number): string {
  const measured = Object.values(SPECIMENS_MEASURED).find((specimen) => specimen.nm === nm);
  return nm === AXIS_END ? "1 µm" : `${measured ? nm.toFixed(measured.digits) : nm} nm`;
}

function Label({
  x,
  y,
  size,
  ink,
  weight = 500,
  tracking = weight === 500 ? 0.055 : 0,
  anchor = "start",
  children,
}: {
  x: number;
  y: number;
  size: number;
  ink: string;
  weight?: 500 | 600;
  /** In em. The metadata register is tracked open (DESIGN.md §2). */
  tracking?: number;
  anchor?: "start" | "middle" | "end";
  children: ReactNode;
}) {
  return (
    <text
      x={px(x)}
      y={px(y)}
      fontSize={size}
      fontWeight={weight}
      letterSpacing={size * tracking}
      textAnchor={anchor}
      fill={ink}
    >
      {children}
    </text>
  );
}

/** What answers the pointer in a part of the instrument, and the ring of its keyboard focus. The
 *  parent is a focusable `group`. */
function HitArea({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return (
    <>
      <rect x={px(x)} y={y} width={px(width)} height={height} fill="transparent" />
      <rect
        x={px(x - 3)}
        y={y - 3}
        width={px(width + 6)}
        height={height + 6}
        fill="none"
        stroke={SIGNAL}
        strokeWidth={LINE.strong}
        className="pointer-events-none opacity-0 group-focus-visible:opacity-100"
      />
    </>
  );
}

export interface RulerReading {
  /** The length being read, or null when nothing is. */
  nm: number | null;
  /** The methods whose range holds that length, or the one being pointed at. */
  lit: SpecimenTier[];
  specimen?: SpecimenKey;
  pinned?: SpecimenKey;
  /** Where the reading line stands, shown or not. */
  length: number;
}

export function ScaleRuler({
  box,
  lang,
  methods,
  reading,
  track,
  onPin,
  onRead,
  onRelease,
  onGoToMethod,
  className,
}: {
  box: Box;
  lang: Lang;
  methods: ScaleMethod[];
  reading: RulerReading;
  track: Track;
  onPin: (key: SpecimenKey) => void;
  /** Moves the reading line. `hold` keeps it there after the pointer leaves. */
  onRead: (nm: number, how: "hover" | "hold" | "key") => void;
  onRelease: () => void;
  onGoToMethod: (tier: SpecimenTier) => void;
  className?: string;
}) {
  const { width, stacked, compact } = box;
  const { decade, specimenY, specimenHeight, caliperY, axisY, upperBar, lowerBar, height } = rulerLayout(box);
  const small = width < 512;
  const ticks = axisTicks(stacked ? "whole" : "fine");
  const ticksTop = axisY + 1;
  const specimenScale = specimenHeight / SPECIMEN_BOX.frameHeight;
  const specimenX = (i: number) => i * decade + (stacked ? decade / 2 : 56 * specimenScale + 8);

  const nearestTick = (event: PointerEvent<SVGGElement>) => {
    const { left, width: rendered } = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const distance = (nm: number) => Math.abs(left + axisX(nm, rendered) - event.clientX);
    return ticks.reduce((best, tick) => (distance(tick.nm) < distance(best) ? tick.nm : best), ticks[0].nm);
  };
  const onProbeKey = (event: KeyboardEvent) => {
    const from = reading.length;
    const next = ticks.find((tick) => tick.nm > from)?.nm ?? AXIS_END;
    const previous = ticks.findLast((tick) => tick.nm < from)?.nm ?? AXIS_START;
    const decades = Math.log10(from);
    const target: Record<string, number> = {
      ArrowRight: next,
      ArrowUp: next,
      ArrowLeft: previous,
      ArrowDown: previous,
      PageUp: Math.min(AXIS_END, 10 ** (Math.floor(decades) + 1)),
      PageDown: Math.max(AXIS_START, 10 ** (Math.ceil(decades) - 1)),
      Home: AXIS_START,
      End: AXIS_END,
    };
    if (!Object.hasOwn(target, event.key)) return;
    event.preventDefault();
    onRead(target[event.key], "key");
  };

  const covering = methods.filter(({ range: [low, high] }) => low <= reading.length && reading.length <= high);

  return (
    <div className={`relative ${className ?? ""}`}>
      {SPECIMEN_KEYS.map((key, i) =>
        (["light", "dark"] as const).map((theme) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${key}-${theme}`}
            src={withBasePath(`/figures/scale/${key}-${theme}.svg`)}
            alt=""
            loading="lazy"
            decoding="async"
            className={`absolute max-w-none ${theme === "light" ? "dark:hidden" : "hidden dark:block"}`}
            style={{
              left: `${(100 * (specimenX(i) - (SPECIMEN_BOX.width * specimenScale) / 2)) / width}%`,
              top: `${(100 * (specimenY - (SPECIMEN_BOX.height * specimenScale) / 2)) / height}%`,
              width: `${(100 * SPECIMEN_BOX.width * specimenScale) / width}%`,
            }}
          />
        )),
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={lang === "ko" ? "멀티스케일 길이 눈금과 계산 방법" : "Length scales and methods"}
        className="relative block h-auto w-full select-none overflow-visible tabular-nums"
        onKeyDown={(event) => {
          if (event.key === "Escape") onRelease();
        }}
      >
        {SPECIMEN_KEYS.map((key, i) => {
          const { nm, ends, below } = SPECIMENS_MEASURED[key];
          const names = SPECIMEN_NAMES[key][lang];
          const centre = specimenX(i);
          const labelX = stacked ? centre : centre + 56 * specimenScale + 12;
          const labelY = stacked ? 16 : specimenY - 4;
          const [a, b] = ends.map(([x, y]) => [centre + x * specimenScale, specimenY + y * specimenScale]);
          const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [nx, ny] = [(a[1] - b[1]) / span, (b[0] - a[0]) / span];
          // The dimension line runs beside the two measured points, on the side of the axis.
          const offset = below ? caliperY + LINE.thin / 2 - a[1] : 8;
          const [from, to] = [a, b].map(([x, y]) => [x + nx * offset, y + ny * offset]);
          const extensions = [from, to].map(([x, y], end) => {
            const clear = below ? y - (specimenY + below[end] * specimenScale) - 4 : offset - 2;
            const at = (d: number) => `${px(x + nx * d)} ${px(y + ny * d)}`;
            return {
              line: clear > 4 ? `M${at(-clear)}L${at(-4)}` : "",
              stop: `M${at(-Math.min(4, clear))}L${at(4)}`,
            };
          });
          const target = axisX(nm, width);
          const tip = axisY - 8;
          const leader = connectorPath(
            [(from[0] + to[0] + nx) / 2, (from[1] + to[1] + ny) / 2],
            [target, tip],
            [nx, ny],
          );
          const description = `${names.what} ${formatLength(nm)}`;
          return (
            <g
              key={key}
              role="button"
              tabIndex={0}
              aria-pressed={reading.pinned === key}
              aria-label={description}
              className="group cursor-pointer outline-none!"
              {...track({ part: "specimen", key })}
              onClick={() => onPin(key)}
              onKeyDown={(event) => {
                if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
                event.preventDefault();
                onPin(key);
              }}
            >
              <title>{description}</title>
              <Label
                x={labelX}
                y={labelY}
                size={small ? 11 : 12}
                tracking={small ? 0 : undefined}
                ink={SUB}
                anchor={stacked ? "middle" : "start"}
              >
                {compact ? names.short : names.name}
              </Label>
              <Label
                x={labelX}
                y={labelY + (stacked ? 16 : 24)}
                size={stacked ? 12 : compact ? 14 : 16}
                ink={INK}
                weight={600}
                anchor={stacked ? "middle" : "start"}
              >
                {formatLength(nm)}
              </Label>
              <g fill="none">
                <path d={extensions.map(({ line }) => line).join("")} stroke={RULE} strokeWidth={LINE.hair} />
                <path
                  d={`M${px(from[0])} ${px(from[1])}L${px(to[0])} ${px(to[1])}${extensions.map(({ stop }) => stop).join("")}`}
                  stroke={SUB}
                  strokeWidth={LINE.thin}
                />
                <path data-scale-leader={key} d={leader} stroke={RULE} strokeWidth={LINE.thin} />
                <path
                  d={leader}
                  stroke={SIGNAL}
                  strokeWidth={LINE.medium}
                  className={FADE}
                  style={{ opacity: reading.specimen === key ? 1 : 0 }}
                />
              </g>
              <path
                data-scale-tip={key}
                d={`M${px(target - 2)} ${tip}h4v4l-2 4l-2 -4Z`}
                fill={reading.specimen === key ? SIGNAL : SUB}
              />
              <HitArea x={i * decade + 4} y={0} width={decade - 8} height={caliperY + 8} />
            </g>
          );
        })}

        <g
          data-scale-axis=""
          role="slider"
          tabIndex={0}
          aria-label={lang === "ko" ? "길이에 맞는 계산 방법" : "Methods at a given length"}
          aria-valuemin={AXIS_START}
          aria-valuemax={AXIS_END}
          aria-valuenow={reading.length}
          aria-valuetext={[formatLength(reading.length), ...covering.map((method) => method.title)].join(", ")}
          className="group cursor-ew-resize touch-pan-y outline-none!"
          {...track({ part: "axis" })}
          onPointerMove={(event) => onRead(nearestTick(event), "hover")}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            event.currentTarget.focus({ preventScroll: true });
            onRead(nearestTick(event), "hold");
          }}
          onKeyDown={onProbeKey}
        >
          <g aria-hidden="true">
            <rect y={axisY} width={width} height={LINE.thin} fill={INK} />
            {TICK.map(({ length, weight, ink }, grade) => (
              <path
                key={grade}
                data-scale-ticks={grade}
                d={tickPath(
                  ticks.filter((tick) => tick.grade === grade && tick.nm !== AXIS_START),
                  width,
                  weight,
                  ticksTop,
                  length,
                )}
                stroke={ink}
                strokeWidth={weight}
              />
            ))}
            <rect x={0} y={ticksTop} width={LINE.strong} height={TICK[0].length} fill={SIGNAL} />
            {DECADE_LABELS.map(([nm, label]) => (
              <Label
                key={label}
                x={axisX(nm, width)}
                y={axisY + 40}
                size={small ? 11 : 13}
                weight={600}
                ink={INK}
                anchor={nm === AXIS_START ? "start" : nm === AXIS_END ? "end" : "middle"}
              >
                {label}
              </Label>
            ))}
            {width >= 896 &&
              ticks
                .filter((tick) => tick.grade === 1)
                .map(({ nm }) => (
                  <Label key={nm} x={axisX(nm, width)} y={axisY + 40} size={11} ink={SUB} anchor="middle">
                    {nm}
                  </Label>
                ))}
            {methods.map(({ tier, range: [low, high] }) => (
              <rect
                key={tier}
                x={px(axisX(low, width))}
                // The two ranges that share a stretch of the axis stay apart.
                y={ticksTop + TICK[0].length + (tier === "allatom" ? 2 : 0)}
                width={px(axisX(high, width) - axisX(low, width))}
                height={LINE.strong}
                fill={LEVEL_INK[tier].mark}
                className={FADE}
                style={{ opacity: reading.lit.includes(tier) ? 1 : 0 }}
              />
            ))}
            <ReadingLine reading={reading} shown={reading.nm !== null} width={width} y={ticksTop} height={TICK[0].length} />
          </g>
          <HitArea x={0} y={axisY} width={width} height={44} />
        </g>
        <g aria-hidden="true" className={FADE} style={{ opacity: reading.nm === null ? 0 : 1 }}>
          <Label x={small ? 8 : 12} y={lowerBar + 24} size={small ? 11 : 13} weight={600} ink={INK}>
            {formatLength(reading.nm ?? reading.length)}
          </Label>
        </g>

        {/* Guides from the powers of ten to the ends of the bars, and between the two bars. They run
            through the jaws, so each lies on the inner side of the boundary it marks. */}
        <path
          d={[0, 1, 2, 3, 4]
            .map((k) => {
              const x = k === 0 ? 1 : k === 4 ? width - 1 : k * decade;
              const between = k * decade + (2 - k) / 2;
              return (
                `M${px(x)} ${axisY + 48}V${upperBar - 6}` +
                (k % 4 ? `M${px(between)} ${upperBar + (k === 3 ? 1 : 6)}V${lowerBar - 6}` : "")
              );
            })
            .join("")}
          stroke={RULE}
          strokeWidth={LINE.thin}
          fill="none"
        />
        {/* On to the method rows: into the branch that runs down beside them, or straight down where
            the rows are a single column. */}
        <path
          data-scale-trunk=""
          d={
            stacked
              ? [1, 3].map((k) => `M${px(k * decade + (2 - k) / 2)} ${lowerBar + 6}V${height}`).join("")
              : connectorPath([decade + 0.5, lowerBar + 6], [decade - 16, height])
          }
          stroke={RULE}
          strokeWidth={LINE.thin}
          fill="none"
        />

        {methods.map(({ tier, title, scale, range: [low, high] }) => {
          const { mark, text, wash } = LEVEL_INK[tier];
          const [start, end] = [axisX(low, width), axisX(high, width)];
          // The all-atom range overlaps two others and takes the lower line.
          const lower = tier === "allatom";
          const y = lower ? lowerBar : upperBar;
          const inward = lower ? -1 : 1;
          const area = { x: start, y: lower ? lowerBar - 8 : upperBar - 36, width: end - start, height: 44 };
          const labelY = y + (lower ? 24 : -12);
          const shared = [1, 2].filter((k) => low <= 10 ** (k - 1) && high >= 10 ** k);
          const multiples = (grade: 1 | 2) =>
            shared.flatMap((k) =>
              ticks
                .filter((tick) => tick.grade === grade)
                .map((tick) => axisX(tick.nm, width))
                .filter((x) => x > k * decade && x < (k + 1) * decade),
            );
          const teeth = (grade: 1 | 2, reach: number) =>
            multiples(grade)
              .map((x) => `M${px(x)} ${y + inward}V${y + inward * reach}`)
              .join("");
          return (
            <a
              key={tier}
              href={`#scale-${tier}`}
              aria-label={`${title} ${scale}`}
              className="group outline-none!"
              {...track({ part: "method", tier })}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onGoToMethod(tier);
              }}
            >
              <rect
                x={px(area.x)}
                y={area.y}
                width={px(area.width)}
                height={area.height}
                fill={wash}
                className={FADE}
                style={{ opacity: reading.lit.includes(tier) ? 1 : 0 }}
              />
              {/* Where two methods share a decade, both bars turn their multiples towards each other. */}
              {shared.map((k) => (
                <rect
                  key={k}
                  x={px(k * decade)}
                  y={lower ? y - 12 : y + 1}
                  width={px(decade)}
                  height={11}
                  fill={wash}
                />
              ))}
              <path data-scale-bar={tier} d={barPath(start, end, y, LINE.strong)} fill={mark} />
              <Label x={start + (small ? 8 : 12)} y={labelY} size={small ? 11 : 13} weight={600} ink={text}>
                {stacked && lang === "en" ? SCALE_SHORT[tier].en : TIER_LABEL[tier][lang]}
              </Label>
              {decade >= (lang === "ko" ? 172 : 256) && (
                <Label x={end - 12} y={labelY} size={12} ink={text} anchor="end">
                  {scale}
                </Label>
              )}
              <path d={teeth(1, 9)} stroke={mark} strokeWidth={LINE.thin} />
              <path d={teeth(2, 5)} stroke={mark} strokeWidth={LINE.hair} opacity={0.65} />
              <path
                d={[1, 2, 3]
                  .map((k) => k * decade)
                  .filter((x) => x > start && x < end)
                  .map((x) => `M${px(x)} ${y - 1}v-5`)
                  .join("")}
                stroke={mark}
                strokeWidth={LINE.thin}
              />
              <rect
                x={px(start + 1)}
                y={y - LINE.bold / 2}
                width={px(end - start - 2)}
                height={LINE.bold}
                fill={mark}
                className={FADE}
                style={{ opacity: reading.lit.includes(tier) ? 1 : 0 }}
              />
              <HitArea {...area} />
            </a>
          );
        })}
      </svg>
    </div>
  );
}

/** The red line that marks the length being read. The small rulers carry it too. It keeps its place
 *  while it fades out. */
export function ReadingLine({
  reading,
  shown,
  width,
  y,
  height,
}: {
  reading: RulerReading;
  shown: boolean;
  width: number;
  y: number;
  height: number;
}) {
  return (
    <rect
      x={-LINE.strong / 2}
      y={y}
      width={LINE.strong}
      height={height}
      fill={SIGNAL}
      className={FADE}
      style={{ opacity: shown ? 1 : 0 }}
      transform={`translate(${px(axisX(reading.nm ?? reading.length, width))} 0)`}
    />
  );
}
