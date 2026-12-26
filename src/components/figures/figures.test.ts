import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import allatom from "./generated/allatom";
import dft from "./generated/dft";
import meso from "./generated/meso";
import mlff from "./generated/mlff";

const ROOT = join(__dirname, "../../..");
const layouts = [dft, mlff, allatom, meso].flatMap((art) => [art.wide, art.narrow]);
const layers = layouts.flatMap(({ under, over }) => (under ? [under, over] : [over]));
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => match[1]);

describe("home figures", () => {
  it("gives every id on the page one owner and points every reference at its own layer", () => {
    const ids = layers.map((layer) => all(layer.markup + layer.labels.ko.join(""), / id="([^"]+)"/g));
    expect(new Set(ids.flat()).size).toBe(ids.flat().length);
    layers.forEach((layer, i) => {
      const references = all(layer.markup + layer.labels.ko.join(""), /(?:href="|url\()#([^")]+)/g);
      expect(references.filter((id) => !ids[i].includes(id))).toEqual([]);
    });
  });

  it("defines every themed value for both themes", () => {
    const [light, dark] = readFileSync(join(__dirname, "generated/palette.css"), "utf8").split(".dark");
    const used = new Set(layers.flatMap((layer) => all(JSON.stringify(layer), /var\((--f\d+)\)/g)));
    for (const name of used) {
      expect(light).toContain(`${name}:`);
      expect(dark).toContain(`${name}:`);
    }
  });

  it("has every label in both languages", () => {
    for (const { markup, labels } of layers) {
      const slots = all(markup, /\{(\d+)\}/g).length;
      expect(labels.ko).toHaveLength(slots);
      expect(labels.en).toHaveLength(slots);
      expect(markup + labels.en.join("")).not.toMatch(/[가-힣]/);
    }
  });

  it("has every render it shows", () => {
    for (const { render } of layouts) {
      expect(existsSync(join(ROOT, "public", render.light))).toBe(true);
      expect(existsSync(join(ROOT, "public", render.dark))).toBe(true);
    }
  });
});
