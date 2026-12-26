import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import { LINE, lineUnits } from "./lineWeight";

describe("line weights", () => {
  it("steps by √2", () => {
    const steps = Object.values(LINE);
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i] / steps[i - 1]).toBeCloseTo(Math.SQRT2, 1);
    }
  });

  it("matches the --line-* variables", () => {
    const css = readFileSync(resolve(__dirname, "../app/globals.css"), "utf8");
    const declared = Object.fromEntries(
      [...css.matchAll(/--line-([a-z]+):\s*([\d.]+)px;/g)].map((m) => [m[1], Number(m[2])]),
    );
    expect(declared).toEqual(LINE);
  });
});

describe("lineUnits", () => {
  it("renders at the requested CSS px whatever the scale", () => {
    for (const rendered of [184, 260, 520, 1040]) {
      const units = lineUnits(LINE.medium, 520, rendered);
      expect(units * (rendered / 520)).toBeCloseTo(LINE.medium, 10);
    }
  });

  it("stays finite before the box is measured", () => {
    expect(lineUnits(LINE.thin, 520, 0)).toBe(LINE.thin);
  });
});
