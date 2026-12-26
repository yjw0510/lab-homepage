import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import { getAllMultiscaleAreas } from "@/lib/multiscale";
import { axisTicks, axisX, barPath, parseRange, rulerLayout, tickPath } from "./scaleAxis";
import { SPECIMENS_MEASURED } from "./scaleSpecimens.generated";

const DATA = resolve(__dirname, "../../../public/data");
const json = (file: string) => JSON.parse(readFileSync(resolve(DATA, file), "utf8"));
const distance = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe("home page length axis", () => {
  it("puts 1, 10 and 100 nm on column boundaries 3, 6 and 9 at every width", () => {
    for (const width of [342, 704, 960, 1088]) {
      expect([0.1, 1, 10, 100, 1000].map((nm) => axisX(nm, width))).toEqual(
        [0, 3, 6, 9, 12].map((k) => expect.closeTo((k * width) / 12, 6)),
      );
    }
  });

  it("reads every method's range from its front matter", () => {
    const ranges = Object.fromEntries(getAllMultiscaleAreas().map(({ slug, scale }) => [slug, parseRange(scale!)]));
    expect(ranges).toEqual({ dft: [0.1, 1], mlff: [1, 10], allatom: [1, 100], meso: [10, 1000] });
    expect(() => parseRange("about 1 nm")).toThrow();
  });

  it("has one tick per value, in order", () => {
    expect(axisTicks("sparse")).toHaveLength(13);
    expect(axisTicks("whole")).toHaveLength(37);
    const fine = axisTicks("fine").map((tick) => tick.nm);
    expect(fine).toHaveLength(141);
    expect(fine.every((nm, i) => i === 0 || nm > fine[i - 1])).toBe(true);
  });

  it("keeps the end ticks and the bars inside the axis", () => {
    const decades = axisTicks("whole").filter((tick) => tick.grade === 0);
    expect(tickPath(decades, 1088, 2, 117, 16)).toBe("M1 117v16M272 117v16M544 117v16M816 117v16M1087 117v16");
    const xs = [...barPath(0, 272, 196, 2).matchAll(/[MH]([\d.]+)/g)].map(([, x]) => Number(x));
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs) + 2).toBe(272);
  });

  it("ends on the 4px grid, where the first method row starts", () => {
    for (const box of [
      { width: 342, stacked: true, compact: true },
      { width: 704, stacked: false, compact: true },
      { width: 960, stacked: false, compact: false },
      { width: 1088, stacked: false, compact: false },
    ]) {
      expect(rulerLayout(box).height % 4).toBe(0);
    }
  });
});

describe("specimen lengths", () => {
  it("match the data they were measured from", () => {
    const { atoms, elements, bonds } = json("multiscale/allatom/molecule.json") as {
      atoms: number[][];
      elements: string[];
      bonds: [number, number, number][];
    };
    const [c, o] = bonds.find(([a, b, order]) => order === 2 && elements[a] === "C" && elements[b] === "O")!;
    expect(SPECIMENS_MEASURED.co.nm).toBeCloseTo(distance(atoms[c], atoms[o]) / 10, 9);
    const span = Math.max(...atoms.flatMap((a) => atoms.map((b) => distance(a, b))));
    expect(SPECIMENS_MEASURED.caffeine.nm).toBeCloseTo(span / 10, 9);

    const manifest = json("dna/manifest.json");
    expect(SPECIMENS_MEASURED.melt.nm).toBe(manifest.system.box_dimensions[0]);
    const bin = readFileSync(resolve(DATA, "dna", manifest.assets.aa_positions.path));
    const pairs: number[][] = json("dna/cg/bp_mapping.json").bpAtomGroups;
    const centre = (ids: number[]) =>
      [0, 1, 2].map((k) => ids.reduce((sum, i) => sum + bin.readFloatLE(12 * i + 4 * k), 0) / ids.length);
    expect(SPECIMENS_MEASURED.duplex.nm).toBeCloseTo(distance(centre(pairs[0]), centre(pairs.at(-1)!)), 9);
  });
});
