/**
 * import-figures.mjs
 *
 * Brings the four home figures from _workspace/2026-12-25-astra/ into the site.
 *   public/figures/home/*.webp                        the renders, copied byte for byte
 *   src/components/figures/generated/<id>.ts          the lettering and leader lines as SVG markup
 *   src/components/figures/generated/palette.css      every value that differs between the themes
 *
 * Usage: node scripts/import-figures.mjs
 *
 * Rerun it whenever the source files change. It stops without writing anything if a Korean label or
 * description has no English below, or if a drawing holds something it does not know how to carry.
 *
 * Every figure ships a light and a dark SVG that differ in colours and opacities only. They become
 * one SVG here, with those values as CSS variables, so the page does not carry the lettering twice.
 */

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "_workspace/2026-12-25-astra");
const PUBLIC = join(ROOT, "public/figures/home");
const GENERATED = join(ROOT, "src/components/figures/generated");

// ─── Which file is which ──────────────────────────────────────────────

const forceField = { 544: "wide", 342: "mobile" };
const FIGURES = {
  dft: {
    folder: "1-dft",
    render: (theme) => `assets/dft-${theme}.webp`,
    over: (theme, width) => `assets/dft-${theme}-${width}.svg`,
  },
  mlff: {
    folder: "2-mlff",
    render: (theme, width) => `assets/mlff-${theme}-${width}.webp`,
    over: (theme, width) => `assets/mlff-${theme}-${width}.svg`,
  },
  allatom: {
    folder: "3-forcefield",
    render: (theme, width) => `${forceField[width]}-${theme}.webp`,
    over: (theme, width) => `${forceField[width]}-${theme}.svg`,
  },
  meso: {
    folder: "4-meso",
    render: (theme, width) => `meso-${width}.webp`,
    under: (theme, width) => `${theme}-${width}-trace.svg`,
    over: (theme, width) => `${theme}-${width}.svg`,
  },
};

// ─── English ──────────────────────────────────────────────────────────
// Keyed by the Korean in the source files. A label drawn as outlines also says which edge of the
// Korean the English keeps, and its weight. Each English word takes the place of a Korean one, in
// both layouts, so it has to be about as short. `dx`, in em, re-centres a caption under its picture
// where the English is wider.

const start = (en, weight) => ({ en, weight, anchor: "start" });
const middle = (en, weight) => ({ en, weight, anchor: "middle" });
const end = (en, weight) => ({ en, weight, anchor: "end" });

const LABELS = {
  dft: {
    "1회": { ...middle("#1", 700), dx: -0.4 },
    "11회": middle("#11", 700),
    "59회": start("#59", 700),
    "33조각": { ...start("33 parts", 500), dx: -0.4 },
    "1조각": start("1 part", 500),
    "밀도 편차": end("vs. #59", 600),
    "수렴 기준": middle("Threshold", 600),
    "1.18배": middle("1.18×", 600),
    "0.16배": end("0.16×", 600),
    "반복": end("SCF", 500),
  },
  mlff: {
    "거리": start("Pair", 700),
    "사잇각": start("Angle", 700),
    "105쌍": end("×105", 500),
    "양자 계산값으로 학습": middle("Trained on QM data", 600),
    "모든 원자의 에너지 합": middle("Sum over all atoms", 600),
    "원자별 힘": middle("Atomic forces", 600),
  },
  allatom: {
    "결합 신축": start("Bond", 700),
    "결합각 굽힘": start("Angle", 700),
    "결합 회전": start("Torsion", 700),
    "반발과 인력": start("LJ", 700),
    "정전기력": start("Coulomb", 700),
    "물 분자의 궤적": middle("Water path", 700),
    "물의 궤적": middle("Water", 700),
    "항별 힘의 방향": start("Term forces", 700),
    "항별 힘": start("Force", 700),
    "합력": end("Net", 700),
  },
  meso: {
    "DNA 염기쌍": { en: "DNA base pair" },
    "고분자 용융체": { en: "Polymer melt" },
    "원자 41개 · 2배 확대": { en: "41 atoms · 2× scale" },
    "사슬 100개": { en: "100 chains" },
    "사슬당 비드 80개": { en: "80 beads per chain" },
    "비드 1개": { en: "1 bead" },
  },
};

const ALT = {
  "원자핵 108개의 위치를 고정하고 PO-T2T의 전자 밀도를 갱신했습니다. 첫 회에 33조각이던 등치면은 11회에 하나로 이어집니다. 분자 둘레의 막대는 각 등치면에서 구한 밀도 편차입니다. 에너지 변화량의 절댓값은 52회에 기준의 1.18배이고, 59회에 0.16배로 처음 기준을 밑돕니다. 오른쪽에는 수렴한 계산에서 얻은 에너지와 두 오비탈을 표시했습니다. 파란 면과 붉은 면은 각각 오비탈의 음과 양을 뜻합니다.":
    "The electron density of PO-T2T is updated with its 108 nuclei held fixed. The isosurface is in 33 pieces at the first iteration and joins into one at iteration 11. The bars around the molecule are the density deviation measured on each isosurface. The absolute energy change is 1.18 times the threshold at iteration 52, and at iteration 59 it falls below the threshold for the first time, to 0.16 times. On the right are the energy and two orbitals from the converged calculation. Blue and red surfaces are the negative and positive phases of an orbital.",
  "나트륨 이온에서 3.6 Å 이내에 산소 5개와 수소 10개가 있다. 이웃 15개까지의 거리와 이웃 105쌍이 이루는 각을 원소별로 구분해 숫자로 바꾼다. 양자 계산값으로 학습한 모델은 원자별 에너지 몫을 예측한다. 계 전체 원자의 몫을 합한 에너지를 원자 위치에 대해 미분하고 부호를 바꾸면 힘이다.":
    "Five oxygen and ten hydrogen atoms lie within 3.6 Å of a sodium ion. The distances to these 15 neighbours and the angles formed by their 105 pairs are turned into numbers, separately for each element. A model trained on quantum calculations predicts the energy contribution of each atom. The contributions of all atoms add up to the total energy, and its negative derivative with respect to an atom's position is the force on that atom.",
  "다섯 가지 퍼텐셜 에너지와 원자에 작용하는 힘. 물속의 카페인. 결합 신축 1.505 Å, 결합각 굽힘 123.7°, 결합 회전 −9.0°, 반발과 인력 3.81 Å, 정전기력 1.98 Å. 황색 눈금은 49.8 ps부터 0.2 ps 간격으로 잰 열한 값이고 큰 점은 52.0 ps의 값입니다. 접선의 화살표는 퍼텐셜 에너지가 낮아지는 쪽을 가리킵니다. 항마다 세로축의 배율이 다릅니다. 분자 위의 화살표는 각 항이 한 원자에 가하는 힘의 방향을 나타냅니다. 아래 식은 원자 하나에 작용하는 합력을 뜻합니다.":
    "Five potential energy terms and the forces on the atoms. Caffeine in water. Bond stretching 1.505 Å, angle bending 123.7°, bond rotation −9.0°, short-range repulsion and attraction 3.81 Å, electrostatic force 1.98 Å. The ochre ticks are eleven values measured every 0.2 ps from 49.8 ps, and the large dot is the value at 52.0 ps. The arrow on each tangent points towards lower potential energy. Each term has its own vertical scale. The arrows on the molecule show the direction of the force each term exerts on one atom. The equation at the bottom is the net force on one atom.",
  "DNA 이중 나선에서 19번째 염기쌍의 원자 41개를 금빛 비드 하나로 묶는다. 위쪽 염기쌍은 아래 나선의 두 배로 확대했다. 반투명 비드는 이웃 염기쌍에 대응한다. 오른쪽은 별도로 계산한 고분자 용융체다. 사슬 100개를 담은 상자의 한 모서리를 잘라 내부를 보였다. 각 사슬은 비드 80개로 이루어진다. 파란 사슬 양 끝에 고리를 표시했다. 같은 길이의 막대는 왼쪽 아래 나선에서 2 nm, 오른쪽 상자에서 20 nm를 나타낸다.":
    "The 41 atoms of the 19th base pair of a DNA double helix are grouped into one golden bead. The base pair above is drawn at twice the scale of the helix below. The translucent beads are the neighbouring base pairs. On the right is a polymer melt from a separate calculation. One corner of the box of 100 chains is cut away to show the inside. Each chain has 80 beads, and rings mark both ends of the blue chain. Bars of the same length stand for 2 nm on the helix at the lower left and 20 nm on the box at the right.",
};

// ─── Reading ──────────────────────────────────────────────────────────

const HANGUL = /[가-힣]/;
const PRETENDARD_EM = 2048; // font units per em, which the outlined glyphs are drawn in
const THEMED = /^(fill|stroke|stop-color|opacity|fill-opacity|stroke-opacity|stop-opacity)$/;
const ROOT_ATTRIBUTES = /^(xmlns|xmlns:xlink|width|height|viewBox|role|aria-label|xml:lang|font-family)$/;

const problems = new Set();
const palette = new Map(); // "light|dark" → variable name

function themed(light, dark) {
  const key = `${light}|${dark}`;
  if (!palette.has(key)) palette.set(key, `--f${palette.size}`);
  return `var(${palette.get(key)})`;
}

function readSvg(file) {
  const { window } = new JSDOM(readFileSync(file, "utf8"), { contentType: "image/svg+xml" });
  return window.document.documentElement;
}

/** Drops what only the source file needs and makes the ids unique on the page. */
function clean(svg, prefix) {
  for (const { name } of svg.attributes) {
    if (!ROOT_ATTRIBUTES.test(name)) problems.add(`${prefix}: unexpected <svg ${name}>`);
  }
  const walker = svg.ownerDocument.createTreeWalker(svg, 4 /* text */);
  const blanks = [];
  while (walker.nextNode()) {
    if (!walker.currentNode.data.trim() && !walker.currentNode.parentNode.closest("text")) blanks.push(walker.currentNode);
  }
  blanks.forEach((node) => node.remove());

  for (const style of svg.querySelectorAll("style")) {
    // A style element inlined in a page applies to the whole page.
    if (!/^text\{font-family:[^}]*\}$/.test(style.textContent.trim())) problems.add(`${prefix}: unexpected <style>`);
    style.remove();
  }
  svg.querySelectorAll("title, desc").forEach((node) => node.remove());

  const ids = new Map();
  for (const element of svg.querySelectorAll("[id]")) {
    ids.set(element.id, `${prefix}-${ids.size}`);
    element.id = ids.get(element.id);
  }
  const used = new Set();
  const renamed = (id) => {
    if (!ids.has(id)) problems.add(`${prefix}: nothing has the id ${id}`);
    used.add(ids.get(id));
    return ids.get(id);
  };
  for (const element of svg.querySelectorAll("*")) {
    for (const { name, value } of [...element.attributes]) {
      if (name === "xlink:href" || name === "href") {
        element.removeAttribute(name);
        element.setAttribute("href", `#${renamed(value.slice(1))}`);
      } else if (value.startsWith("url(#")) {
        element.setAttribute(name, `url(#${renamed(value.slice(5, -1))})`);
      } else if (name.startsWith("data-") || name === "font-family") {
        element.removeAttribute(name);
      } else {
        // Scales come with float noise such as 0.005566406249999999.
        element.setAttribute(name, value.replace(/-?\d*\.\d{10,}/g, (n) => String(Number(Number(n).toPrecision(9)))));
      }
    }
  }
  for (const element of svg.querySelectorAll("[id]")) if (!used.has(element.id)) element.removeAttribute("id");
}

/** Turns the light SVG into the one for both themes. */
function mergeThemes(light, dark, name) {
  const a = [...light.querySelectorAll("*")];
  const b = [...dark.querySelectorAll("*")];
  if (a.length !== b.length) return problems.add(`${name}: the light and dark drawings have different parts`);
  a.forEach((element, i) => {
    if (element.tagName !== b[i].tagName || element.attributes.length !== b[i].attributes.length) {
      problems.add(`${name}: part ${i} is not the same in both themes`);
    }
    for (const { name: attribute, value } of [...element.attributes]) {
      const other = b[i].getAttribute(attribute);
      if (other === value) continue;
      if (other === null || !THEMED.test(attribute)) {
        problems.add(`${name}: <${element.tagName} ${attribute}> differs between the themes`);
      } else {
        element.setAttribute(attribute, themed(value, other));
      }
    }
  });
}

// ─── Labels ───────────────────────────────────────────────────────────

/** Pen position, type size and ink extent of a label drawn as glyph outlines. */
function measureOutlines(group, svg) {
  const [ox, oy] = (group.getAttribute("transform") ?? "translate(0 0)").match(/^translate\((\S+) (\S+)\)$/).slice(1).map(Number);
  const glyphs = [...group.querySelectorAll("path, use")].map((glyph) => {
    const [x, y, scale] = glyph.getAttribute("transform").match(/^translate\((\S+) (\S+)\) scale\((\S+) /).slice(1).map(Number);
    const d = glyph.getAttribute("d") ?? svg.querySelector(glyph.getAttribute("href")).getAttribute("d");
    return { x: ox + x, y: oy + y, scale, d, fill: glyph.getAttribute("fill") };
  });
  let left = Infinity;
  let right = -Infinity;
  for (const { x, scale, d } of glyphs) {
    for (const [, command, numbers] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
      if (!"MLHVQCTSZ".includes(command)) throw new Error(`glyph command ${command}`);
      if (command === "V" || command === "Z") continue;
      const values = numbers.match(/-?[\d.]+/g).map(Number);
      const xs = command === "H" ? values : values.filter((_, i) => i % 2 === 0);
      left = Math.min(left, ...xs.map((v) => x + v * scale));
      right = Math.max(right, ...xs.map((v) => x + v * scale));
    }
  }
  const [first] = glyphs;
  return { start: first.x, middle: (left + right) / 2, end: right, y: first.y, size: first.scale * PRETENDARD_EM, fill: group.getAttribute("fill") ?? first.fill };
}

const round = (n) => String(Math.round(n * 100) / 100);

/** Replaces each Korean label with {0}, {1}, … and returns the markup of both languages. */
function takeLabels(svg, id, serialize) {
  const labels = { ko: [], en: [] };
  for (const element of svg.querySelectorAll("g[aria-label], text")) {
    const text = element.tagName === "text" ? element.textContent : element.getAttribute("aria-label");
    element.removeAttribute("aria-label");
    if (!HANGUL.test(text)) continue;
    const label = LABELS[id][text];
    if (!label) {
      problems.add(`${id}: LABELS has no English for the label "${text}"`);
      continue;
    }
    let english;
    if (element.tagName === "text") {
      english = element.cloneNode();
      english.textContent = label.en;
    } else {
      const at = measureOutlines(element, svg);
      english = svg.ownerDocument.createElementNS(svg.namespaceURI, "text");
      english.setAttribute("x", round(at[label.anchor] + (label.dx ?? 0) * at.size));
      english.setAttribute("y", round(at.y));
      english.setAttribute("font-size", round(at.size));
      english.setAttribute("font-weight", label.weight);
      english.setAttribute("text-anchor", label.anchor);
      english.setAttribute("fill", at.fill);
      english.textContent = label.en;
    }
    element.replaceWith(svg.ownerDocument.createTextNode(`{${labels.ko.length}}`));
    labels.ko.push(serialize(element));
    labels.en.push(serialize(english));
  }
  return labels;
}

/** One SVG layer of one drawing, for both themes. */
function readLayer(id, width, folder, file, prefix) {
  const [light, dark] = ["light", "dark"].map((theme) => readSvg(join(folder, file(theme, width))));
  clean(light, prefix);
  clean(dark, prefix);
  mergeThemes(light, dark, prefix);
  const serializer = new light.ownerDocument.defaultView.XMLSerializer();
  const serialize = (node) => serializer.serializeToString(node).replace(/ xmlns(:xlink)?="[^"]*"/g, "");
  const labels = takeLabels(light, id, serialize);
  return { viewBox: light.getAttribute("viewBox"), markup: [...light.childNodes].map(serialize).join(""), labels };
}

/** The figure's description: from the preview page, or from its SVG if the page has none. */
function readAlt(id, folder, figure) {
  const { document } = new JSDOM(readFileSync(join(folder, "미리보기.html"), "utf8")).window;
  const page = document.querySelector("figure[aria-label]")?.getAttribute("aria-label").replace(/^[^.]*폭 \d+픽셀\.\s*/, "");
  const svg = readSvg(join(folder, figure.over("light", 544)));
  const ko = page ?? ["title", "desc"].flatMap((name) => svg.querySelector(`:scope > ${name}`)?.textContent ?? []).join(". ");
  if (!ALT[ko]) problems.add(`${id}: ALT has no English for the description "${ko}"`);
  return { ko, en: ALT[ko] };
}

// ─── Main ─────────────────────────────────────────────────────────────

const renders = new Map(); // public name → source file
const modules = Object.entries(FIGURES).map(([id, figure]) => {
  const folder = join(SOURCE, figure.folder);

  const layout = (width) => {
    const render = (theme) => {
      const file = join(folder, figure.render(theme, width));
      const name = basename(file).startsWith(id) ? basename(file) : `${id}-${basename(file)}`;
      renders.set(name, file);
      return `/figures/home/${name}`;
    };
    return {
      render: { light: render("light"), dark: render("dark") },
      ...(figure.under && { under: readLayer(id, width, folder, figure.under, `${id}-${width}-under`) }),
      over: readLayer(id, width, folder, figure.over, `${id}-${width}`),
    };
  };
  return [id, { alt: readAlt(id, folder, figure), wide: layout(544), narrow: layout(342) }];
});

if (problems.size) {
  console.error(`\nNothing was written.\n${[...problems].map((p) => `  ${p}`).join("\n")}`);
  process.exit(1);
}

for (const folder of [PUBLIC, GENERATED]) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
}
for (const [name, file] of renders) cpSync(file, join(PUBLIC, name));

const NOTE = "Generated by scripts/import-figures.mjs. Do not edit.";
for (const [id, art] of modules) {
  const body = `// ${NOTE}\nimport type { FigureArt } from "../ScaleFigure";\n\nconst art: FigureArt = ${JSON.stringify(art, null, 2)};\n\nexport default art;\n`;
  writeFileSync(join(GENERATED, `${id}.ts`), body);
  console.log(`${id}.ts ${(body.length / 1024).toFixed(0)} KB`);
}
const rule = (selector, side) =>
  `${selector} {\n${[...palette].map(([key, name]) => `  ${name}: ${key.split("|")[side].toLowerCase()};\n`).join("")}}\n`;
writeFileSync(join(GENERATED, "palette.css"), `/* ${NOTE} */\n${rule(".scale-figure", 0)}${rule(".dark .scale-figure", 1)}`);
