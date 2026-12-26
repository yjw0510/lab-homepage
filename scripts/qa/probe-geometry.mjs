// How exactly the parts of a page interlock.
//
//   node scripts/qa/probe-geometry.mjs <url> [width ...]
//   node scripts/qa/probe-geometry.mjs http://localhost:3111/ko/research-topics 1440 1024 390
//
// Without widths it takes the desktop, tablet and mobile ones. For each width it prints what it
// measured and every value past the tolerances of DESIGN.md §3d, and exits with 1 when there is
// one. An `NA` line means the page has nothing for that check to measure. For the multiscale
// instrument, put the scene in the url: /ko/multiscale?step=2 (0 to 7).
//
//   columns   The page column (`.max-w-6xl`) and, in every twelve-column grid, the content edge
//             of each cell against k/12 of that column. Below 768px a cell starts at 0.
//   ruler     The ticks of `.scale-ruler`, read from the pixels because CSS draws them as a
//             background, and both ends of the span bars above them.
//   headings  The centre of a red square against the centre of the first line beside it.
//   photos    The gap between a photo and the text beside it.
//   ends      Both ends of a connector against the border it should touch: the topic curves,
//             which appear when the pointer is on a paper, and the arrows between MLFF boxes.
//             Arrows inside an SVG schematic are left out: nothing in the markup says which
//             shape they point at.
import { chromium } from "playwright";
import sharp from "sharp";
import { VIEWPORTS } from "./sceneCatalog.mjs";

const [url, ...widthArguments] = process.argv.slice(2);
if (!url) {
  console.error("usage: node scripts/qa/probe-geometry.mjs <url> [width ...]");
  process.exit(2);
}
const widths = widthArguments.length
  ? widthArguments.map(Number)
  : [VIEWPORTS.desktop.width, VIEWPORTS.tablet.width, VIEWPORTS.mobile.width];

/** DESIGN.md §3d, in CSS px. */
const TOLERANCE = { column: 0.5, tick: 0.5, firstLine: 1, end: 1 };
/** The clear space DESIGN.md §3 puts between the first cell and the text. */
const READING_SPACE = 24;
/** Device pixels per CSS px, so that a tick is located to half a CSS px. */
const SCALE = 2;
/** Lengths on the log axis, as fractions of its width: each decade, and 2 to 9 inside each. */
const DECADES = [0, 0.25, 0.5, 0.75, 1];
const LOG_MINORS = DECADES.slice(0, 4).flatMap((start) =>
  [2, 3, 4, 5, 6, 7, 8, 9].map((m) => start + Math.log10(m) / 4),
);

/**
 * Everything the DOM can answer. Each check returns `rows` of { what, off, limit }, where `off`
 * is the signed distance in px from where the part should be.
 */
const measureDom = ({ tolerance, readingSpace }) => {
  const box = (el) => el.getBoundingClientRect();
  const visible = (el) => el.checkVisibility({ visibilityProperty: true }) && box(el).width > 0;
  const number = (value) => Number.parseFloat(value) || 0;
  const text = (el) => (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 28);
  const name = (el) => {
    const classes = el.getAttribute("class")?.split(/\s+/).filter(Boolean).slice(0, 3).join(".");
    return `${el.tagName.toLowerCase()}${classes ? `.${classes}` : ""}`;
  };
  const contentLeft = (el) => {
    const style = getComputedStyle(el);
    return box(el).left + number(style.borderLeftWidth) + number(style.paddingLeft);
  };
  const contentRight = (el) => {
    const style = getComputedStyle(el);
    return box(el).right - number(style.borderRightWidth) - number(style.paddingRight);
  };

  // columns
  const frames = [...document.querySelectorAll(".max-w-6xl")].filter(visible);
  const reference = frames.find((frame) => frame.closest("main")) ?? frames[0];
  const columns = { rows: [], note: "" };
  if (reference) {
    const start = contentLeft(reference);
    const width = contentRight(reference) - start;
    const narrow = innerWidth < 768;
    columns.note = `page column ${start.toFixed(2)} to ${(start + width).toFixed(2)}, 1/12 = ${(width / 12).toFixed(2)}`;
    for (const frame of frames) {
      const where = `page column in ${frame.closest("nav, main, footer")?.tagName.toLowerCase()}`;
      columns.rows.push({ what: `${where}, left`, off: contentLeft(frame) - start, limit: tolerance.column });
      columns.rows.push({ what: `${where}, right`, off: contentRight(frame) - start - width, limit: tolerance.column });
    }
    for (const grid of document.querySelectorAll(".max-w-6xl *")) {
      const style = getComputedStyle(grid);
      if (style.display !== "grid" || !visible(grid)) continue;
      const tracks = style.gridTemplateColumns.split(" ").length;
      if (tracks < 9 && !/ledger-grid|grid-cols-12/.test(grid.className)) continue;
      if (narrow && tracks > 1) {
        columns.rows.push({ what: `${name(grid)} keeps ${tracks} columns below 768px`, off: tracks - 1, limit: 0 });
        continue;
      }
      for (const cell of grid.children) {
        if (!visible(cell) || /absolute|fixed/.test(getComputedStyle(cell).position)) continue;
        const x = contentLeft(cell) - start;
        const k = narrow ? 0 : Math.round((x * 12) / width);
        columns.rows.push({
          what: `boundary ${k}, ${name(cell)} in ${name(grid)}`,
          sample: text(cell),
          off: x - (k * width) / 12,
          limit: tolerance.column,
        });
      }
    }
  }

  // headings
  const swatch = document.body.appendChild(document.createElement("i"));
  swatch.style.color = "var(--primary)";
  const red = getComputedStyle(swatch).color;
  swatch.remove();
  const headings = { rows: [], note: "" };
  for (const square of document.querySelectorAll("body *")) {
    const { width, height, top } = box(square);
    if (width < 6 || width > 16 || Math.abs(width - height) > 0.5) continue;
    if (getComputedStyle(square).backgroundColor !== red || !visible(square)) continue;
    const walker = document.createTreeWalker(square.parentElement, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !node.data.trim()) node = walker.nextNode();
    if (!node) continue;
    // A strut one line high at the start of the text is the first line box. The glyphs' own box
    // is not: the browser rounds the baseline to a whole pixel.
    const line = document.createElement("span");
    const strut = line.appendChild(document.createElement("span"));
    strut.style.cssText = "display:inline-block;width:0;height:1lh;vertical-align:top";
    node.replaceWith(line);
    line.append(node);
    const { top: lineTop, height: lineHeight } = box(strut);
    line.replaceWith(node);
    headings.rows.push({
      what: `red square in ${name(square.parentElement)}`,
      sample: text(square.parentElement),
      off: top + height / 2 - (lineTop + lineHeight / 2),
      limit: tolerance.firstLine,
    });
  }

  // photos
  const photos = { rows: [], note: "" };
  for (const image of document.querySelectorAll("main img")) {
    // The Blender renders have their own frame and no text beside them.
    if (!visible(image) || image.currentSrc.includes("/renders/")) continue;
    let cell = image;
    while (cell.parentElement && !text(cell.parentElement)) cell = cell.parentElement;
    const beside = [...cell.parentElement.children].find((el) => el !== cell && visible(el) && text(el));
    if (!beside) continue;
    let photo = image;
    while (photo.parentElement !== cell.parentElement && number(getComputedStyle(photo.parentElement).borderRightWidth)) {
      photo = photo.parentElement;
    }
    const sideBySide = box(beside).top < box(photo).bottom && box(beside).left > box(photo).left;
    const gap = sideBySide ? contentLeft(beside) - box(photo).right : box(beside).top - box(photo).bottom;
    photos.note = `photo ${box(photo).width.toFixed(2)} wide, ${gap.toFixed(2)} ${sideBySide ? "left of" : "above"} the text`;
    photos.rows.push({
      what: `gap to the text ${sideBySide ? "beside" : "below"} the photo, short of ${readingSpace}px by`,
      sample: text(beside),
      off: Math.min(0, gap - readingSpace),
      limit: tolerance.column,
    });
  }

  // ends: arrows between two boxes
  const ends = { rows: [], note: "" };
  const arrows = [...document.querySelectorAll(".mlff-flow-conn, [data-mlff-panel] + :not([data-mlff-panel])")];
  for (const arrow of arrows) {
    const [before, after] = [arrow.previousElementSibling, arrow.nextElementSibling];
    if (!before || !after || !visible(arrow)) continue;
    const strokes = [...arrow.querySelectorAll("path, line, polyline, polygon, .mlff-flow-line, .mlff-flow-arrowhead")].map(box);
    if (!strokes.length) continue;
    const vertical = box(after).top >= box(before).bottom - 1;
    const [near, far] = vertical ? ["top", "bottom"] : ["left", "right"];
    // The outermost border on the side that faces the arrow. Text with no border has no face.
    const face = (el, side, pick) => {
      const edges = [el, ...el.querySelectorAll("*")]
        .filter((part) => visible(part) && number(getComputedStyle(part)[`border-${side}-width`]))
        .map((part) => box(part)[side]);
      return edges.length ? pick(...edges) : null;
    };
    const tail = face(before, far, Math.max);
    const tip = face(after, near, Math.min);
    const what = `${vertical ? "vertical" : "horizontal"} ${name(arrow)}`;
    if (tail !== null) {
      ends.rows.push({ what: `${what}, tail to the box before it`, sample: text(before), off: Math.min(...strokes.map((s) => s[near])) - tail, limit: tolerance.end });
    }
    if (tip !== null) {
      ends.rows.push({ what: `${what}, tip to the box after it`, sample: text(after), off: Math.max(...strokes.map((s) => s[far])) - tip, limit: tolerance.end });
    }
  }

  return { columns, headings, photos, ends };
};

/** Reads the ticks of one ruler from a screenshot and compares them with the axis positions. */
async function measureRuler(page, ruler) {
  await ruler.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const { left, top, width, height, log, bars } = await ruler.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      // Down to the top face of the baseline, where the ticks have to end.
      height: rect.height - Number.parseFloat(getComputedStyle(el).borderBottomWidth),
      log: el.classList.contains("scale-ruler-log"),
      bars: [...el.parentElement.querySelectorAll("*")]
        .filter((part) => part !== el && getComputedStyle(part).backgroundColor !== "rgba(0, 0, 0, 0)")
        .map((part) => part.getBoundingClientRect())
        .filter((bar) => bar.height >= 1.5 && bar.height <= 4.5 && bar.width > rect.width / 20)
        .map((bar) => ({ start: bar.left - rect.left, end: bar.right - rect.left })),
    };
  });

  const clip = { x: Math.floor(left) - 1, y: Math.floor(top), width: Math.ceil(width) + 3, height: Math.ceil(height) + 1 };
  const { data, info } = await sharp(await page.screenshot({ clip, animations: "disabled" }))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // The leftmost column lies outside the ruler, so it shows the bare page.
  const inked = (x, y) => {
    const at = (y * info.width + x) * 3;
    return [0, 1, 2].reduce((sum, c) => sum + Math.abs(data[at + c] - data[c]), 0) > 24;
  };
  const lastRow = Math.round((top + height - clip.y) * SCALE) - 1;
  const ticks = [];
  for (let x = 0; x < info.width; x += 1) {
    let rise = 0;
    while (rise <= lastRow && inked(x, lastRow - rise)) rise += 1;
    if (rise < 2 * SCALE) continue;
    const at = x / SCALE + clip.x - left;
    const previous = ticks.at(-1);
    if (previous && at - previous.end < 0.01) {
      previous.end += 1 / SCALE;
      previous.height = Math.max(previous.height, rise / SCALE);
    } else {
      ticks.push({ start: at, end: at + 1 / SCALE, height: rise / SCALE });
    }
  }
  const tallest = Math.max(0, ...ticks.map((tick) => tick.height));
  const majors = ticks.filter((tick) => tick.height > tallest - 1);

  const kind = log ? "log ruler" : "ruler";
  // A tick's left edge is its coordinate. The last one is drawn inside the right end.
  const offFrom = (fraction, candidates) => {
    const target = fraction * width;
    const offs = candidates.map((tick) => (fraction === 1 ? tick.end : tick.start) - target);
    return offs.reduce((best, off) => (Math.abs(off) < Math.abs(best) ? off : best), Infinity);
  };
  const percent = (fraction) => `${(fraction * 100).toFixed(1)}%`;
  const rows = DECADES.map((fraction) => ({
    what: `${kind}, long tick at ${percent(fraction)}`,
    off: offFrom(fraction, majors),
    limit: TOLERANCE.tick,
  }));
  if (log) {
    for (const fraction of LOG_MINORS) {
      rows.push({ what: `${kind}, short tick at ${percent(fraction)}`, off: offFrom(fraction, ticks), limit: TOLERANCE.tick });
    }
    if (!bars.length) rows.push({ what: "log ruler has no span bars above it", off: Infinity, limit: 0 });
    for (const [index, bar] of bars.entries()) {
      for (const side of ["start", "end"]) {
        const nearest = DECADES.reduce((a, b) => (Math.abs(b * width - bar[side]) < Math.abs(a * width - bar[side]) ? b : a));
        rows.push({
          what: `span bar ${index + 1}, ${side} against ${percent(nearest)}`,
          off: bar[side] - nearest * width,
          limit: TOLERANCE.tick,
        });
      }
    }
  }
  return { rows, note: `${kind} ${width.toFixed(2)} wide, ${ticks.length} ticks, ${bars.length} bars` };
}

/** Puts the pointer on every paper in turn and measures the curves that appear. */
async function measureCurves(page) {
  const papers = page.locator("[data-pub-slug]");
  if (!(await page.locator("[data-topic-sidebar]").count())) return { rows: [], note: "" };
  const rows = [];
  let curves = 0;
  for (const paper of await papers.all()) {
    await paper.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await paper.hover();
    await page.waitForTimeout(120);
    const found = await paper.evaluate((card) => {
      const topics = [...document.querySelectorAll("[data-topic-sidebar]")];
      let shared = card.parentElement;
      while (!shared.contains(topics[0])) shared = shared.parentElement;
      const distance = (point, el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        const outside = Math.hypot(
          Math.max(left - point.x, 0, point.x - right),
          Math.max(top - point.y, 0, point.y - bottom),
        );
        return outside || Math.min(point.x - left, right - point.x, point.y - top, bottom - point.y);
      };
      return [...shared.querySelectorAll("svg path")]
        .filter((path) => getComputedStyle(path).fill === "none" && !path.closest("a, button"))
        .map((path) => {
          const matrix = path.getScreenCTM();
          const at = (length) => path.getPointAtLength(length).matrixTransform(matrix);
          const points = [at(0), at(path.getTotalLength())];
          const nearest = (elements) => Math.min(...elements.flatMap((el) => points.map((point) => distance(point, el))));
          return { paper: nearest([card]), topic: nearest(topics) };
        });
    });
    curves += found.length;
    const sample = await paper.getAttribute("data-pub-slug");
    for (const curve of found) {
      rows.push({ what: "topic curve, end to the paper", sample, off: curve.paper, limit: TOLERANCE.end });
      rows.push({ what: "topic curve, end to the topic", sample, off: curve.topic, limit: TOLERANCE.end });
    }
  }
  if (!curves) rows.push({ what: "no topic curve appeared on any paper", off: Infinity, limit: 0 });
  return { rows, note: `${curves} topic curves` };
}

function print(check, { rows, note }) {
  // A rounding step of the layout engine is not an error of the page.
  const over = rows.filter(({ off, limit }) => Math.abs(off) > limit + 0.02);
  const status = rows.length === 0 ? "NA  " : over.length ? "OVER" : "ok  ";
  console.log(`  ${status} ${check.padEnd(9)}${rows.length} measured${over.length ? `, ${over.length} over` : ""}${note ? `; ${note}` : ""}`);
  const groups = new Map();
  for (const row of over) {
    const key = `${row.what}|${row.off.toFixed(2)}`;
    groups.set(key, { ...row, count: (groups.get(key)?.count ?? 0) + 1 });
  }
  for (const { what, sample, off, count } of groups.values()) {
    const value = Number.isFinite(off) ? `${off > 0 ? "+" : ""}${off.toFixed(2)}px` : "missing";
    console.log(`         ${value.padStart(10)}  ${what}${sample ? ` "${sample}"` : ""}${count > 1 ? ` (${count} times)` : ""}`);
  }
  return over.length;
}

const browser = await chromium.launch();
let overs = 0;
try {
  for (const width of widths) {
    // Reduced motion: every part is at rest and the topic curves appear at once.
    const page = await browser.newPage({
      viewport: { width, height: VIEWPORTS.desktop.height },
      deviceScaleFactor: SCALE,
      reducedMotion: "reduce",
    });
    await page.goto(url, { waitUntil: "load", timeout: 120_000 });
    await page.evaluate(() => document.fonts.ready);
    // Hydration may still swap a phone layout for a desktop one.
    await page.waitForTimeout(2_500);

    console.log(`${width}px  ${page.url()}`);
    const { columns, headings, photos, ends } = await page.evaluate(measureDom, {
      tolerance: TOLERANCE,
      readingSpace: READING_SPACE,
    });
    if (!columns.rows.length) columns.rows.push({ what: "no page column (.max-w-6xl) found", off: Infinity, limit: 0 });
    const rulers = [];
    for (const ruler of await page.locator(".scale-ruler").all()) {
      if (await ruler.isVisible()) rulers.push(await measureRuler(page, ruler));
    }
    const curves = await measureCurves(page);
    overs += print("columns", columns);
    overs += print("ruler", {
      rows: rulers.flatMap(({ rows }) => rows),
      note: rulers.map(({ note }) => note).join("; "),
    });
    overs += print("headings", headings);
    overs += print("photos", photos);
    overs += print("ends", { rows: [...ends.rows, ...curves.rows], note: curves.note });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(overs ? `${overs} over tolerance` : "all within tolerance");
if (overs) process.exitCode = 1;
