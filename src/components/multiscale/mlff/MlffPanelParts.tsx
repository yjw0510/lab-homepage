"use client";

import type { ReactNode } from "react";
import { LINE } from "@/lib/lineWeight";
import { arrowPath, AXIS, Label } from "./MlffMarks";
import type { StageLayout } from "./mlffLayout";

const TONE = {
  dft: { header: "border-lv-dft-line bg-lv-dft-wash", title: "text-lv-dft-text" },
  mlff: { header: "border-lv-mlff-line bg-lv-mlff-wash", title: "text-lv-mlff-text" },
};

/** Distance from the first panel to the trunk that gathers its rows, and the radius of the bends
 *  into it and out of it. The label stands between the trunk and the next panel. */
const TRUNK = 6;

/** Caption sizes that change with the room the stage has. */
export const captionType = ({ small }: StageLayout) => ({
  figure: small ? "text-[13px] leading-[18px] font-semibold" : "text-[14px] leading-[20px] font-semibold",
  lead: small ? "text-[13px] leading-[17px] font-semibold" : "text-[14px] leading-[19px] font-semibold",
  note: small ? "text-[12px] leading-[16px]" : "text-[13px] leading-[19px]",
});

/** Three panels and the two gutters between them. Every panel spans all rows of this grid, so a
 *  heading or a caption that wraps in one column moves the row in all three. */
export function PanelRow({ layout, rows, children }: {
  layout: StageLayout;
  rows: string;
  children: ReactNode;
}) {
  const { stacked, width, gap } = layout;
  const column = `${width + 2}px`;
  return (
    <div
      className="grid flex-1 justify-center text-pretty break-keep text-foreground tabular-nums"
      style={stacked
        ? { gridTemplateColumns: column }
        : { gridTemplateColumns: `${column} ${gap}px ${column} ${gap}px ${column}`, gridTemplateRows: rows }}
    >
      {children}
    </div>
  );
}

export function Panel({ name, tone, layout, title, detail, label, children }: {
  name: string;
  tone: keyof typeof TONE;
  layout: StageLayout;
  title: string;
  detail: string;
  label: string;
  children: ReactNode;
}) {
  const { stacked, tight, small, side, grow } = layout;
  // English titles are a third longer. At 14px they stay on one line in a low stage.
  const titleSize = tight
    ? "text-[14px] leading-[20px]"
    : `text-[16px] leading-[21px] ${small ? "[&:lang(en)]:text-[14px]" : ""}`;
  return (
    <section
      data-mlff-panel={name}
      aria-label={label}
      className="grid min-w-0 border border-border bg-card"
      style={stacked ? undefined : { gridRow: "1 / -1", gridTemplateRows: "subgrid" }}
    >
      <header
        className={`border-b ${TONE[tone].header}`}
        style={{ padding: `${grow(7, 12)}px ${side}px ${grow(7, 11)}px` }}
      >
        <h3 className={`type-heading ${TONE[tone].title} ${titleSize}`}>
          {title}
        </h3>
        <p className={`${tight ? "text-[12px] leading-[17px]" : "text-[13px] leading-[18px]"} text-balance`} style={{ marginTop: grow(2, 5) }}>
          {detail}
        </p>
      </header>
      {children}
    </section>
  );
}

/** The arrow between two panels. It leaves the border of one and its tip lies on the border of
 *  the next. `feeders` are heights of rows that run into it through a shared trunk. */
export function PanelArrow({ layout, y, label, tone = "mlff", feeders, selected = 0 }: {
  layout: StageLayout;
  y: number;
  label?: string;
  tone?: keyof typeof TONE;
  feeders?: number[];
  selected?: number;
}) {
  const { stacked, width, gap } = layout;
  const color = `var(--lv-${tone})`;
  if (stacked) {
    const x = (width + 2) / 2;
    return (
      <svg width={width + 2} height={gap} aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
        <path d={arrowPath([x, 0], [x, gap], LINE.medium)} fill={color} />
        {label ? <Label x={x + 24} y={gap / 2} weight={600}>{label}</Label> : null}
      </svg>
    );
  }

  const bend = feeders ? TRUNK : 0;
  const branch = (from: number) => {
    const rise = Math.sign(y - from) * Math.min(bend, Math.abs(y - from) / 2);
    return `M0,${from}Q${bend},${from},${bend},${from + rise}V${y - rise}Q${bend},${y},${2 * bend},${y}`;
  };
  return (
    // One pixel tall and overflowing: a drawing with its own height would hold the row open when
    // the stage shrinks.
    <svg
      className="overflow-visible"
      style={{ gridRow: 2 }}
      width={gap}
      height={1}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {feeders ? (
        <>
          <g fill="none" stroke={color} strokeWidth={LINE.thin} opacity=".6">
            {feeders.map((from, i) => <path key={i} d={branch(from)} />)}
          </g>
          <path d={branch(feeders[selected])} fill="none" stroke={color} strokeWidth={LINE.medium} />
        </>
      ) : null}
      <path d={arrowPath([2 * bend, y], [gap, y], LINE.medium)} fill={color} />
      {label ? <Label x={(bend + gap) / 2} y={y + 20} weight={600} fill={AXIS}>{label}</Label> : null}
    </svg>
  );
}
