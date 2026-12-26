"use client";

import "katex/dist/katex.min.css";
import katex from "katex";

/** Inline math at the size of a 16px reading. KaTeX's own stylesheet is unlayered, so setting its
 *  size takes an important utility. */
export function Formula({ latex }: { latex: string }) {
  return (
    <span
      className="text-base font-normal leading-none [&_.katex]:text-[1em]! [&_.katex]:leading-none!"
      dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { throwOnError: false }) }}
    />
  );
}

/** Four significant figures, as a plain number or as a power of ten where that is shorter. */
export function energyLatex(energy: number) {
  const [mantissa, exponent] = Number(energy.toPrecision(4)).toExponential().split("e");
  const power = Number(exponent);
  if (power >= -2 && power < 3) return String(Number(energy.toPrecision(4)));
  return `${mantissa === "1" ? "" : `${mantissa}\\times `}10^{${power}}`;
}

/** An energy in hartree, in the DFT level's ink. */
export function EnergyValue({ energy }: { energy: number }) {
  return (
    <span className="flex items-baseline gap-1.5 text-lv-dft-text">
      <Formula latex={energyLatex(energy)} />
      <span className="type-mono-meta text-[13px]">Ha</span>
    </span>
  );
}
