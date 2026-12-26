"use client";

import { LINE } from "@/lib/lineWeight";
import type { AllAtomCueFamily, AllAtomForceFieldTerm } from "../allatom/allAtomPagePolicy";
import { forceFieldTermFamily } from "../allatom/allAtomPagePolicy";
import { PLOT_CAP_HALF, PLOT_COLORS, PlotContainer, plotTextWidth } from "./PlotContainer";

const TERM_COLORS: Record<AllAtomForceFieldTerm, string> = {
  Ubond: "#22d3ee",
  Uangle: "#22c55e",
  Udihedral: "#f59e0b",
  UvdW: "#8b5cf6",
  UCoul: "#3b82f6",
};

const TERMS: Array<{
  id: AllAtomForceFieldTerm;
  label: Record<"en" | "ko", string>;
}> = [
  { id: "Ubond", label: { en: "bond", ko: "결합" } },
  { id: "Uangle", label: { en: "bond angle", ko: "결합각" } },
  { id: "Udihedral", label: { en: "bond rotation", ko: "결합 회전" } },
  { id: "UvdW", label: { en: "short range", ko: "단거리 힘" } },
  { id: "UCoul", label: { en: "charges", ko: "전기력" } },
];

/** Box height as a share of the distance between two rows. */
const BOX_SHARE = 0.45;
/** Clear space inside a box, and between a box and the line that gathers its family. */
const PAD = 6;

export function AllAtomForceFieldPlot({
  accentColor,
  lang = "en",
  activeTerm,
  selectedTerm,
  onTermHover,
  onTermLeave,
  onTermToggle,
}: {
  accentColor: string;
  lang?: string;
  activeTerm?: AllAtomForceFieldTerm | null;
  selectedTerm?: AllAtomForceFieldTerm | null;
  onTermHover?: (term: AllAtomForceFieldTerm) => void;
  onTermLeave?: () => void;
  onTermToggle?: (term: AllAtomForceFieldTerm) => void;
}) {
  const locale = lang === "ko" ? "ko" : "en";

  return (
    <PlotContainer
      ariaLabel={lang === "ko" ? "분자 모양을 유지하는 상호작용과 원자 사이의 상호작용을 더해 총에너지를 구하는 과정" : "The total energy as the sum of interactions within molecules and between atoms"}
      aspectRatio={0.8}
      minHeight={255}
      maxHeight={320}
    >
      {({ width, height, font }) => {
        const highlightFamily = activeTerm ? forceFieldTermFamily(activeTerm) : null;

        // Both families keep one row pitch about one centre line, so the two rows on the right fall
        // halfway between the three on the left.
        const headingBlock = font.tick + PAD;
        const pitch = (height - headingBlock - LINE.strong) / (2 + BOX_SHARE);
        const boxHeight = pitch * BOX_SHARE;
        const cy = headingBlock + (boxHeight + 2 * pitch) / 2;

        const laneOf = (family: AllAtomCueFamily) => {
          const terms = TERMS.filter((term) => forceFieldTermFamily(term.id) === family);
          const laneWidth =
            Math.max(...terms.map((term) => plotTextWidth(term.label[locale], font.tick))) + 2 * PAD;
          const side = family === "bonded" ? 1 : -1;
          const outerX = family === "bonded" ? LINE.strong / 2 : width - LINE.strong / 2;
          return {
            family,
            terms,
            laneWidth,
            side,
            boxX: Math.min(outerX, outerX + side * laneWidth),
            innerX: outerX + side * laneWidth,
            spineX: outerX + side * (laneWidth + PAD),
            rowY: (row: number) => cy + (row - (terms.length - 1) / 2) * pitch,
          };
        };
        const lanes = [laneOf("bonded"), laneOf("nonbonded")];

        const outlineOf = (term: AllAtomForceFieldTerm) =>
          activeTerm === term ? LINE.strong : LINE.thin;

        // The total sits midway between the two gathering lines. Its ring is as tall as a box, or
        // half of the space between the lines where that is narrower.
        const cx = (lanes[0].spineX + lanes[1].spineX) / 2;
        const ringRadius = Math.min((lanes[1].spineX - lanes[0].spineX) / 4, boxHeight / 2);
        const nodeRadius = ringRadius / 1.3;
        // An even number of whole dashes closes the ring and puts one where each trunk arrives.
        const circumference = 2 * Math.PI * ringRadius;
        const dashPeriod = circumference / (2 * Math.round(circumference / 14));
        const dash = dashPeriod * (4 / 7);

        return {
          svg: (
            <g>
              <circle cx={cx} cy={cy} r={ringRadius}
                fill="none" stroke={accentColor} strokeWidth={LINE.thin} opacity={0.6}
                strokeDasharray={`${dash} ${dashPeriod - dash}`} strokeDashoffset={dash / 2}
              />
              <circle cx={cx} cy={cy} r={nodeRadius}
                fill="var(--card)" stroke={accentColor} strokeWidth={LINE.strong}
              />
              <text
                x={cx} y={cy + PLOT_CAP_HALF * font.tick * 1.3}
                textAnchor="middle" fill={accentColor}
                fontSize={font.tick * 1.3} fontWeight={700}
              >
                U
              </text>

              {lanes.map(({ family, terms, laneWidth, side, boxX, innerX, spineX, rowY }) => {
                const isFamily = highlightFamily === family;
                const gather = isFamily ? LINE.medium : LINE.thin;
                const firstY = rowY(0);
                const lastY = rowY(terms.length - 1);
                return (
                  <g key={family}>
                    <text
                      x={boxX + laneWidth / 2} y={firstY - boxHeight / 2 - PAD}
                      textAnchor="middle"
                      fill={isFamily ? accentColor : PLOT_COLORS.axisLabel}
                      fontSize={font.tick} fontWeight={700}
                    >
                      {family === "bonded"
                        ? lang === "ko" ? "분자 모양" : "shape"
                        : lang === "ko" ? "원자 사이" : "contacts"}
                    </text>
                    {/* The gathering line reaches the outer faces of the end branches, and the trunk
                        runs from it to the outer face of the ring. */}
                    <path
                      d={`M${spineX} ${firstY - outlineOf(terms[0].id) / 2}V${lastY + outlineOf(terms[terms.length - 1].id) / 2}
                          M${spineX} ${cy}H${cx - side * (ringRadius + LINE.thin / 2)}`}
                      fill="none"
                      stroke={isFamily ? accentColor : PLOT_COLORS.axis}
                      strokeWidth={gather}
                    />
                    {terms.map((term, row) => {
                      const mid = rowY(row);
                      const isActive = activeTerm === term.id;
                      const isSelected = selectedTerm === term.id;
                      const color = TERM_COLORS[term.id];
                      const label = term.label[locale];
                      const outline = outlineOf(term.id);

                      return (
                        <g
                          key={term.id}
                          onMouseEnter={() => onTermHover?.(term.id)}
                          onMouseLeave={onTermLeave}
                          onClick={() => onTermToggle?.(term.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onTermToggle?.(term.id);
                            }
                          }}
                          style={{ cursor: "pointer" }}
                          role="button"
                          tabIndex={0}
                          aria-label={`${lang === "ko" ? "상호작용 선택" : "Select interaction"}: ${label}`}
                          aria-pressed={isSelected}
                        >
                          <rect
                            x={boxX} y={mid - boxHeight / 2} width={laneWidth} height={boxHeight}
                            fill={color} fillOpacity={isActive ? 0.32 : isFamily ? 0.16 : 0.1}
                            stroke={color} strokeWidth={outline}
                          />
                          <text
                            x={boxX + laneWidth / 2} y={mid + PLOT_CAP_HALF * font.tick}
                            textAnchor="middle"
                            fill={isActive ? "var(--foreground)" : PLOT_COLORS.axisLabel}
                            fontSize={font.tick} fontWeight={700}
                          >
                            {label}
                          </text>
                          {/* From the box's outer face to the near face of the gathering line. */}
                          <line
                            x1={innerX + (side * outline) / 2} y1={mid}
                            x2={spineX - (side * gather) / 2} y2={mid}
                            stroke={color} strokeWidth={outline}
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </g>
          ),
        };
      }}
    </PlotContainer>
  );
}
