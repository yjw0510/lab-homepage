// Draws the four specimens above the home page ruler and measures their real lengths.
//
//   node scripts/build-scale-specimens.mjs
//
// Every length is the distance between two points of data the site already ships:
//   co        carbon and oxygen of the first C=O double bond in the caffeine
//   caffeine  the two atoms of the caffeine that are farthest apart
//   duplex    the centres of the first and the last base pair of the 36 bp duplex
//   melt      one edge of the periodic polymer melt cell
// Writes public/figures/scale/<key>-<theme>.svg and src/components/home/scaleSpecimens.generated.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(root + file, "utf8");
const json = (file) => JSON.parse(read(`public/data/${file}.json`));

/** The frame every specimen is fitted into, in CSS px at full size, and the bleed around it that
 *  keeps strokes on the frame's edge inside the file. */
const FRAME = { width: 112, height: 64, bleed: 4 };

const round = (v) => +v.toFixed(4);
const pt = (p) => p.slice(0, 2).map(round).join(" ");
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, t) => a.map((v) => v * t);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const unit = (a) => mul(a, 1 / Math.hypot(...a));
const mid = (a, b) => mul(add(a, b), 0.5);
const distance = (a, b) => Math.hypot(...sub(a, b));
const mean = (points) => [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const [from, to] = [channels(a), channels(b)];
  return `#${from.map((v, i) => Math.round(v * (1 - t) + to[i] * t).toString(16).padStart(2, "0")).join("")}`;
};

function tokens(theme) {
  const css = read("src/app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const block = css.split(theme === "dark" ? ".dark {" : ":root {")[1].split("}")[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
}

const chemistry = read("src/components/multiscale/ballAndStick.ts");
const elementTable = (name) =>
  Object.fromEntries(
    [...chemistry.split(`export const ${name}:`)[1].split("};")[0].matchAll(/^ {2}(\w+): "?(#[\da-f]+|[\d.]+)"?,/gm)]
      .map(([, element, value]) => [element, value]),
  );
const elementColor = elementTable("ELEMENT_HEX");
const vdwNm = elementTable("VDW_NM");

function positions(asset) {
  const bin = readFileSync(`${root}public/data/dna/${asset.path}`);
  if (asset.dtype !== "float32" || asset.unit !== "nm" || bin.length !== asset.shape[0] * 12) throw new Error(asset.path);
  return Array.from({ length: asset.shape[0] }, (_, i) => [0, 1, 2].map((k) => bin.readFloatLE(12 * i + 4 * k)));
}

function measure() {
  const caffeine = json("multiscale/allatom/molecule");
  const { atoms, elements, bonds } = caffeine;
  const carbonyl = bonds.find(([a, b, order]) => order === 2 && elements[a] === "C" && elements[b] === "O").slice(0, 2);
  let span = { nm: 0, ends: [] };
  atoms.forEach((a, i) =>
    atoms.slice(i + 1).forEach((b, j) => {
      const nm = distance(a, b) / 10;
      if (nm > span.nm) span = { nm, ends: [i, i + j + 1] };
    }),
  );

  const manifest = json("dna/manifest");
  const duplexAtoms = positions(manifest.assets.aa_positions);
  const topology = json("dna/aa/topology");
  const pairs = json("dna/cg/bp_mapping").bpAtomGroups.map((ids) => {
    const phosphorus = ids
      .filter((i) => topology.atomNames[i] === "P")
      .sort((a, b) => Number(topology.chainIds[a]) - Number(topology.chainIds[b]));
    if (phosphorus.length !== 2) throw new Error("expected one P atom per strand in a base pair");
    return { strands: phosphorus.map((i) => duplexAtoms[i]), center: mean(ids.map((i) => duplexAtoms[i])) };
  });

  const cell = manifest.system.box_dimensions;
  if (!cell.every((side) => side === cell[0])) throw new Error("expected a cubic cell");

  return {
    caffeine,
    pairs,
    cell: cell[0],
    beads: positions(manifest.assets.cg_positions),
    melt: json("dna/cg/topology"),
    co: { ends: carbonyl, nm: distance(...carbonyl.map((i) => atoms[i])) / 10 },
    span,
    duplex: [pairs[0].center, pairs.at(-1).center],
  };
}

/** Centres a projected point set on the frame and scales it to fit. */
function fit(points, radii, width, height) {
  const range = [0, 1].map((k) => [
    Math.min(...points.map((p, i) => p[k] - radii[i])),
    Math.max(...points.map((p, i) => p[k] + radii[i])),
  ]);
  const scale = Math.min(...range.map(([a, b], i) => [width, height][i] / (b - a)));
  const origin = [...range.map(([a, b]) => (a + b) / 2), 0];
  return { scale, apply: (p) => mul(sub(p, origin), scale) };
}

/** Projection whose x axis runs from one measured point to the other. */
function along([a, b], normal) {
  const x = unit(sub(b, a));
  const y = unit(cross(normal, x));
  const z = cross(x, y);
  return (p) => [dot(p, x), dot(p, y), dot(p, z)];
}

const stroke = (d, color, width, cap = "round") =>
  `<path d="${d}" stroke="${color}" stroke-width="${round(width)}" stroke-linecap="${cap}" stroke-linejoin="round" fill="none"/>`;
const segment = (a, b, color, width, cap) => stroke(`M${pt(a)}L${pt(b)}`, color, width, cap);
const ball = (p, radius, fill, edge, width) =>
  `<circle cx="${round(p[0])}" cy="${round(p[1])}" r="${round(radius)}" stroke-width="${round(width)}" stroke="${edge}" fill="${fill}"/>`;
const byDepth = (items) => items.sort((a, b) => a.z - b.z).map((item) => item.art).join("");
const stops = (list) => list.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join("");

/** Light from azimuth -35 and elevation 50 degrees; the highlight sits on the half vector. */
function sphere(id, base) {
  const [azimuth, elevation] = [-35, 50].map((degrees) => (degrees * Math.PI) / 180);
  const light = [Math.sin(azimuth) * Math.cos(elevation), -Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)];
  const half = unit(add(light, [0, 0, 1]));
  const [white, black] = ["#fcfcfc", "#100f0f"];
  return `<radialGradient id="${id}" fx="${round((1 + half[0]) / 2)}" fy="${round((1 + half[1]) / 2)}" r=".5">${stops([
    [0, mix(base, white, 0.98)],
    [0.13, mix(base, white, 0.83)],
    [0.33, mix(base, white, 0.28)],
    [0.57, base],
    [0.88, mix(base, black, 0.42)],
    [1, mix(base, black, 0.23)],
  ])}</radialGradient>`;
}

/** The whole caffeine, or its carbonyl enlarged. */
function molecule(data, enlarged, theme) {
  const { atoms, elements, bonds } = data.caffeine;
  const { ends } = enlarged ? data.co : data.span;
  const ids = enlarged ? ends : atoms.map((_, i) => i);
  const view = along(ends.map((i) => atoms[i]), cross(sub(atoms[2], atoms[1]), sub(atoms[5], atoms[1])));
  // Coordinates are in Å.
  const radius = elements.map((element) => 0.22 * Number(vdwNm[element]) * 10);
  const projection = fit(
    ids.map((i) => view(atoms[i])),
    ids.map((i) => radius[i]),
    enlarged ? FRAME.width - 16 : FRAME.width,
    FRAME.height,
  );
  const xyz = atoms.map((p) => projection.apply(view(p)));
  const color = elements.map((element) => elementColor[element]);
  const rod = 0.105 * projection.scale;
  const items = [];
  const defs = [...new Set(ids.map((i) => elements[i]))].map((element) => sphere(element, elementColor[element]));

  for (const [a, b, order] of bonds) {
    if (!ids.includes(a) || !ids.includes(b)) continue;
    const [A, B] = [xyz[a], xyz[b]];
    const delta = sub(B, A).slice(0, 2);
    const direction = unit(delta);
    const normal = [-direction[1], direction[0]];
    const span = Math.hypot(...delta);
    // Where the rod meets the surface of the ball it runs into.
    const inset = (i) =>
      Math.sqrt(Math.max(0, (radius[i] * projection.scale) ** 2 - (rod * (order === 2 ? 2.25 : 1)) ** 2));
    if (span <= inset(a) + inset(b)) continue;
    const base = mix(color[a], color[b], 0.5);
    const edge = mix(base, "#100f0f", 0.52);
    const lit = normal[1] < 0 ? 1 : -1;
    for (const side of order === 2 ? [-1.25, 1.25] : [0]) {
      const origin = add(A.slice(0, 2), mul(normal, side * rod));
      const start = add(origin, mul(direction, inset(a)));
      const end = add(origin, mul(direction, span - inset(b)));
      let art;
      if (enlarged) {
        const id = `rod${side < 0 ? "a" : "b"}`;
        const across = mul(normal, rod * lit);
        const [from, to] = [add(start, across), sub(start, across)];
        const metal = mix(base, "#3d4552", 0.6);
        defs.push(
          `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${round(from[0])}" y1="${round(from[1])}" x2="${round(to[0])}" y2="${round(to[1])}">${stops([
            [0, edge],
            [0.12, edge],
            [0.13, mix(metal, "#fcfcfc", 0.36)],
            [0.33, mix(metal, "#fcfcfc", 0.91)],
            [0.48, mix(metal, "#fcfcfc", 0.56)],
            [0.76, metal],
            [0.89, mix(metal, "#100f0f", 0.28)],
            [0.9, edge],
            [1, edge],
          ])}</linearGradient>`,
        );
        art = segment(start, end, `url(#${id})`, 2 * rod, "butt");
      } else {
        const sheen = mul(normal, lit * rod * 0.32);
        art =
          segment(start, end, edge, 2 * rod, "butt") +
          segment(start, end, mix(base, "#fcfcfc", 0.42), 1.4 * rod, "butt") +
          segment(add(start, sheen), add(end, sheen), mix(base, "#fcfcfc", 0.87), 0.45 * rod, "butt");
      }
      items.push({ z: Math.min(A[2], B[2]) - rod, art });
    }
  }
  for (const i of ids) {
    const r = radius[i] * projection.scale;
    const line = Math.min(1, r / 4);
    const outline = theme === "dark" ? mix(color[i], "#cecdc3", 0.23) : mix(color[i], "#100f0f", 0.5);
    items.push({ z: xyz[i][2], art: ball(xyz[i], r - line / 2, `url(#${elements[i]})`, outline, line) });
  }
  // Lowest painted point straight below each measured atom.
  const below = ends.map((i) =>
    Math.max(
      ...ids.map((j) => {
        const chord = (radius[j] * projection.scale) ** 2 - (xyz[j][0] - xyz[i][0]) ** 2;
        return chord >= 0 ? xyz[j][1] + Math.sqrt(chord) : -Infinity;
      }),
    ),
  );
  return { art: `<defs>${defs.join("")}</defs>${byDepth(items)}`, ends: ends.map((i) => xyz[i]), below };
}

function doubleHelix(data, token) {
  const view = along(data.duplex, [0, 0, 1]);
  const all = data.pairs.flatMap((pair) => pair.strands.map(view));
  const projection = fit(all, all.map(() => 0.14), FRAME.width, FRAME.height);
  const rungs = data.pairs.map((pair) => pair.strands.map((p) => projection.apply(view(p))));
  const depths = rungs.flat().map((p) => p[2]);
  const near = Math.max(...depths);
  const far = Math.min(...depths);
  const fade = (ink, z) => mix(token.background, ink, 0.45 + (0.55 * (z - far)) / (near - far));
  const inks = [token["lv-dft-text"], token["lv-meso"]];
  const width = projection.scale * 0.21;
  const items = [];
  rungs.forEach((rung, i) => {
    const center = mid(...rung);
    rung.forEach((p, k) => {
      const depth = (p[2] + center[2]) / 2;
      items.push({ z: depth - width / 2, art: segment(p, center, fade(token["muted-foreground"], depth), 0.45 * width) });
      const q = rungs[i + 1]?.[k];
      if (q) {
        // Catmull-Rom through the P atoms, so neighbouring pieces share a tangent.
        const leave = add(p, mul(sub(q, rungs[i - 1]?.[k] ?? p), 1 / 6));
        const arrive = sub(q, mul(sub(rungs[i + 2]?.[k] ?? q, p), 1 / 6));
        const d = `M${pt(p)}C${pt(leave)} ${pt(arrive)} ${pt(q)}`;
        const z = mid(p, q)[2];
        const ink = fade(inks[k], z);
        items.push({ z, art: stroke(d, ink, width) + stroke(d, mix(ink, token.background, 0.24), width * 0.38) });
      }
      items.push({
        z: p[2] + width / 2,
        art: ball(p, width * 0.56, fade(inks[k], p[2]), fade(token.foreground, p[2]), width * 0.12),
      });
    });
  });
  return {
    art: byDepth(items),
    ends: data.duplex.map((p) => projection.apply(view(p))),
    below: [rungs[0], rungs.at(-1)].map((rung) => Math.max(...rung.map((p) => p[1] + width / 2))),
  };
}

function polymerCell(data, token) {
  const side = data.cell;
  const axes = [[1, -1, 0], [1, 1, -2], [1, 1, 1]].map(unit);
  const view = (p) => axes.map((axis) => dot(p, axis));
  // Corner i has bit k set when it lies on the positive side of axis k.
  const corners = Array.from({ length: 8 }, (_, i) => view([0, 1, 2].map((k) => side * (((i >> k) & 1) - 0.5))));
  const projection = fit(corners, corners.map(() => 0), FRAME.width, FRAME.height);
  const corner = corners.map(projection.apply);
  const beads = data.beads.map((p) => projection.apply(view(p)));
  const outline = (ids) => `M${ids.map((i) => pt(corner[i])).join("L")}`;
  const edges = (d, color, width) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="miter"/>`;
  const back = edges(outline([2, 0, 1]) + outline([0, 4]), token["border-strong"], 0.7);
  const front = edges(`${outline([4, 5, 1, 3, 2, 6])}Z${outline([6, 7, 5])}${outline([7, 3])}`, token["muted-foreground"], 1);

  // Two chains in five, in eight layers of depth. Bonds that cross the periodic boundary are left out.
  const reach = Math.max(...corner.map((p) => p[2]));
  const layers = Array.from({ length: 8 }, () => ["", "", ""]);
  for (const [i, j] of data.melt.beadBonds) {
    const chain = data.melt.strandIds[i];
    if (chain % 5 > 1 || sub(data.beads[i], data.beads[j]).some((d) => Math.abs(d) > side / 2)) continue;
    const depth = (mid(beads[i], beads[j])[2] / reach + 1) / 2;
    const kind = chain % 25 === 0 ? 2 : chain % 10 === 0 ? 1 : 0;
    layers[Math.min(7, Math.floor(depth * 8))][kind] += `M${pt(beads[i])}L${pt(beads[j])}`;
  }
  const inks = [token["muted-foreground"], token["lv-dft-text"], token["lv-aa"]];
  const chains = layers.flatMap((kinds, layer) =>
    kinds.map((d, kind) => (d ? stroke(d, mix(token.background, inks[kind], (layer + 3) / 10), kind === 2 ? 1 : 0.7) : "")),
  );
  return { art: back + chains.join("") + front, ends: [corner[2], corner[3]], below: null };
}

const data = measure();
const draw = (theme) => {
  const token = tokens(theme);
  return {
    co: molecule(data, true, theme),
    caffeine: molecule(data, false, theme),
    duplex: doubleHelix(data, token),
    melt: polymerCell(data, token),
  };
};
const lengths = {
  co: { nm: data.co.nm, digits: 3 },
  caffeine: { nm: data.span.nm, digits: 3 },
  duplex: { nm: distance(...data.duplex), digits: 2 },
  melt: { nm: data.cell, digits: 2 },
};

const width = FRAME.width + 2 * FRAME.bleed;
const height = FRAME.height + 2 * FRAME.bleed;
mkdirSync(`${root}public/figures/scale`, { recursive: true });
let specimens;
for (const theme of ["light", "dark"]) {
  specimens = draw(theme);
  for (const [key, { art }] of Object.entries(specimens)) {
    writeFileSync(
      `${root}public/figures/scale/${key}-${theme}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${-width / 2} ${-height / 2} ${width} ${height}">${art}</svg>\n`,
    );
  }
}
const point = (p) => `[${p.slice(0, 2).map(round).join(", ")}]`;
writeFileSync(
  `${root}src/components/home/scaleSpecimens.generated.ts`,
  `// Generated by scripts/build-scale-specimens.mjs. Do not edit.

/** Width and height of the files in public/figures/scale, in CSS px at full size. Their centre is
 *  the origin of every coordinate below. */
export const SPECIMEN_BOX = { width: ${width}, height: ${height}, frameHeight: ${FRAME.height} } as const;

/** \`nm\` is the measured length, \`ends\` the two measured points in the drawing, and \`below\` the
 *  lowest painted point under each of them. The melt cell is measured along a slanted edge and has
 *  no \`below\`. */
export const SPECIMENS_MEASURED = {
${Object.entries(specimens)
  .map(
    ([key, { ends, below }]) =>
      `  ${key}: { nm: ${lengths[key].nm}, digits: ${lengths[key].digits}, ends: [${ends.map(point).join(", ")}], below: ${below ? `[${below.map(round).join(", ")}]` : "null"} },`,
  )
  .join("\n")}
} as const;
`,
);
console.log(Object.entries(lengths).map(([key, { nm, digits }]) => `${key} ${nm.toFixed(digits)} nm`).join(", "));
