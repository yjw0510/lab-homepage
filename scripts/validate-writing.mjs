// Checks the parts of the writing policy that a machine can count: matching locale keys,
// length bands, dashes and middle dots, research-identity words, bibliographic fields, and
// both languages being present. Whether a sentence reads well is for a person to judge, so
// long sentences are printed as a list to reread and never fail the run.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import ts from "typescript";

const ROOT = resolve(import.meta.dirname, "..");
const HANGUL = /[가-힣]/;
const failures = [];
const reread = [];

function fail(message) {
  failures.push(message);
}

function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8");
}

/** Import a data module whose only imports are types. */
async function loadTs(relativePath) {
  const { outputText } = ts.transpileModule(read(relativePath), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

function readMdx(directory) {
  return readdirSync(join(ROOT, directory))
    .filter((name) => name.endsWith(".mdx"))
    .sort()
    .map((name) => ({ name, ...matter(read(join(directory, name))) }));
}

function plain(value) {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[`*_>#|]/g, " ");
}

function wordCount(value) {
  return (plain(value).match(/[A-Za-z0-9]+(?:[³₂₃₄⁺⁻'’-][A-Za-z0-9]+)*/g) ?? []).length;
}

function sentences(value) {
  return value
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .flatMap((line) =>
      plain(line)
        .replace(/^\s*-\s+/, "")
        .split(/(?<!\b(?:Prof|Dr|al|Ph\.D|vs))(?<=[.?!])\s+/),
    )
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function expectWords(label, value, minimum, maximum) {
  const count = wordCount(value);
  if (count < minimum || count > maximum) {
    fail(`${label}: ${count} words; expected ${minimum}-${maximum}`);
  }
}

function expectSentences(label, value, maximum) {
  const count = sentences(value).length;
  if (count > maximum) fail(`${label}: ${count} sentences; expected at most ${maximum}`);
}

function expectBothLanguages(label, en, ko) {
  if (typeof en !== "string" || !en.trim()) fail(`${label}: English copy is missing`);
  if (typeof ko !== "string" || !HANGUL.test(ko)) fail(`${label}: Korean copy is missing`);
}

/** Words nobody uses any more to explain something. */
const DATED = /짝지[어은을으]|짝짓|살피[다는며고]|살핀|살펴/;

/** Every piece of copy goes through here: punctuation fails, a long sentence is listed. */
function checkCopy(label, value, lang) {
  if (/[—–]/.test(value)) fail(`${label}: contains an em or en dash`);
  if (value.includes("·")) fail(`${label}: contains a middle dot`);
  const dated = lang === "ko" && value.match(DATED);
  if (dated) fail(`${label}: dated word "${dated[0]}" (WRITING_POLICY.md 6.7)`);
  for (const sentence of sentences(value)) {
    const size = lang === "ko" ? sentence.length : wordCount(sentence);
    if (size > (lang === "ko" ? 80 : 25)) {
      reread.push(`${label} (${size}${lang === "ko" ? "자" : " words"}): ${sentence}`);
    }
  }
}

// The banned list has one home, the identity test. New leak classes are added there.
const bannedSource = read("src/lib/topicIdentity.test.ts").match(/const BANNED[^=]*=\s*(\[[\s\S]*?\n\]);/);
if (!bannedSource) throw new Error("src/lib/topicIdentity.test.ts: could not read the BANNED list");
const banned = new Function(`return ${bannedSource[1]}`)();

function expectIdentity(label, value) {
  for (const [pattern, name] of banned) {
    const match = value.match(pattern);
    if (match) fail(`${label}: ${name}: "${match[0]}"`);
  }
}

function leafEntries(value, prefix = "") {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return [[prefix, value]];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    leafEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

// Dictionaries
const en = JSON.parse(read("messages/en.json"));
const ko = JSON.parse(read("messages/ko.json"));
const enLeaves = new Map(leafEntries(en));
const koLeaves = new Map(leafEntries(ko));

if (JSON.stringify([...enLeaves.keys()].sort()) !== JSON.stringify([...koLeaves.keys()].sort())) {
  fail("messages/en.json and messages/ko.json do not expose the same keys");
}

for (const [path, value] of enLeaves) {
  const korean = koLeaves.get(path);
  if (typeof value !== "string" || typeof korean !== "string") continue;
  if (!value.trim() !== !korean.trim()) fail(`messages ${path}: filled in only one language`);
  if (/subtitle$/i.test(path)) {
    expectWords(`messages/en.json ${path}`, value, 0, 24);
    expectSentences(`messages/ko.json ${path}`, korean, 2);
  }
  // The affiliation line belongs to the home hero, whose copy is settled.
  if (path === "site.departments") continue;
  checkCopy(`messages/en.json ${path}`, value, "en");
  checkCopy(`messages/ko.json ${path}`, korean, "ko");
}

expectWords("Home description", en.site.description, 18, 30);
expectSentences("Home description, Korean", ko.site.description, 2);

// Research topics
const { topics } = await loadTs("data/topics.ts");

for (const topic of topics) {
  const label = `Research topic ${topic.id}`;
  const kind = topic.kind ?? "research";

  for (const field of ["title", "tagline", "description"]) {
    const [english, korean] = [topic[field], topic[`${field}Ko`]];
    expectBothLanguages(`${label} ${field}`, english, korean);
    checkCopy(`${label} ${field}, English`, english ?? "", "en");
    checkCopy(`${label} ${field}, Korean`, korean ?? "", "ko");
    if (kind === "research") expectIdentity(`${label} ${field}`, `${english}\n${korean}`);
  }

  // A topic that covers a wide range of phenomena may run past the band, so going over is
  // listed and only falling short fails.
  if (kind === "research") {
    const words = wordCount(topic.description);
    const paragraphs = topic.descriptionKo.trim().split(/\n\s*\n/).length;
    if (words < 110) fail(`${label}: ${words} words; expected at least 110`);
    if (words > 190) reread.push(`${label}: ${words} words, over 190`);
    if (paragraphs > 2) reread.push(`${label}, Korean: ${paragraphs} paragraphs, over 2`);
  }
}

// Publications carry a bibliographic record and tags, with no commentary on the paper.
const publications = readMdx("content/publications");

for (const { name, data, content } of publications) {
  if (content.trim()) fail(`${name}: has body text; publications carry no commentary`);
  for (const key of Object.keys(data)) {
    if (/abstract|summary|description/i.test(key)) {
      fail(`${name}: has "${key}"; publications carry no commentary`);
    }
  }
}

const correctedPublicationMetadata = {
  "2017-colloidal-cdse-tetrapod.mdx": { doi: "10.1021/acs.nanolett.7b00096" },
  "2019-symmetry-transitions-grafted-np.mdx": { doi: "10.1021/acs.chemmater.9b01699" },
  "2020-active-microrheology.mdx": { doi: "10.1126/sciadv.aba8766", pages: "eaba8766" },
  "2020-cylindrical-microphase.mdx": { doi: "10.1039/c9sm01603a" },
  "2021-friction-dynamics-glass.mdx": { doi: "10.1039/d0sm02039g" },
  "2024-al-dissolution.mdx": { doi: "10.1021/acs.jpclett.4c02430" },
  "2024-plga-peg-hydrogel.mdx": { doi: "10.1021/acs.biomac.4c00817" },
  "2025-self-assembly-review.mdx": { pages: "011303" },
};

for (const [name, expected] of Object.entries(correctedPublicationMetadata)) {
  const publication = publications.find((entry) => entry.name === name);
  for (const [field, value] of Object.entries(expected)) {
    if (String(publication?.data[field]) !== value) {
      fail(`${name}: ${field} is ${String(publication?.data[field])}; expected ${value}`);
    }
  }
}

// Method articles
const articles = readMdx("content/multiscale");

if (articles.length !== 4) {
  fail(`Multiscale articles: found ${articles.length}; expected 4`);
}

for (const { name, data, content } of articles) {
  const body = content.split(/^## Related Publications$/m)[0];
  const bodyKo = String(data.contentKo ?? "").split(/^## 관련 논문$/m)[0];
  expectWords(`${name} body`, body, 220, 320);
  for (const [field, english, korean] of [
    ["title", data.title, data.titleKo],
    ["shortDescription", data.shortDescription, data.shortDescriptionKo],
    ["body", body, bodyKo],
  ]) {
    expectBothLanguages(`${name} ${field}`, english, korean);
    checkCopy(`${name} ${field}, English`, english ?? "", "en");
    checkCopy(`${name} ${field}, Korean`, korean ?? "", "ko");
  }
}

// Multiscale steps of the pinned stage, checked for as long as the site has them.
// consistency.test.ts holds the Korean bands; the English ones are here.
const STEPS = "src/components/multiscale/levelData.ts";
const { CHOREOGRAPHY } = existsSync(join(ROOT, STEPS)) ? await loadTs(STEPS) : { CHOREOGRAPHY: {} };

for (const [level, { steps }] of Object.entries(CHOREOGRAPHY)) {
  steps.forEach((step, index) => {
    const label = `Multiscale ${level} step ${index + 1}`;
    expectWords(`${label} question`, step.question.en, 12, 28);
    expectWords(`${label} concept`, step.concept.en, 45, 80);
    if (index === 0) expectWords(`${label} takeaway`, step.takeaway.en, 12, 30);

    const pairs = ["title", "question", "concept", "takeaway", "systemCaption"].map((field) => [field, step[field]]);
    for (const [field, copy] of [...pairs, ...step.visualLayers.map((layer) => ["layer", layer.label])]) {
      expectBothLanguages(`${label} ${field}`, copy.en, copy.ko);
      checkCopy(`${label} ${field}, English`, copy.en, "en");
      checkCopy(`${label} ${field}, Korean`, copy.ko, "ko");
    }
  });
}

// The step-by-step lessons. A text module holds inline HTML, and its formulas are not copy.
const LESSONS = "src/components/multiscale/lesson/port";
const lessonNames = existsSync(join(ROOT, LESSONS))
  ? readdirSync(join(ROOT, LESSONS)).filter((name) => existsSync(join(ROOT, LESSONS, name, "text.ko.js")))
  : [];

// "the potential of 3" sends the reader back to look up step 3. Name the thing (WRITING_POLICY.md 4.5).
// The names under a formula are read too. "ℏ를 1로 놓는" is a value, not a step.
const STEP_NUMBER = { ko: /(?<![\d.,])[1-5](?:의|에서|로(?! 놓)|부터|까지|에|을|를)(?=\s|["<])/, en: /\bsteps? \d/i };
function checkStepNumbers(name, lang, { lead, steps, repeat }) {
  for (const copy of [lead, ...[...steps, repeat].flatMap(({ title, text, math }) => [title, text, math])]) {
    const found = copy.replace(/<su[pb]>.*?<\/su[pb]>|<(?!mtext)[^>]*>/g, "").match(STEP_NUMBER[lang]);
    if (found) fail(`Lesson ${name}, ${lang}: points to a step by its number: ${copy.replace(/<[^>]*>/g, "").slice(Math.max(0, found.index - 20), found.index + 30).trim()}`);
  }
}

const lessonCopy = ({ title, lead, steps, repeat, curve }) => [
  ["title", title],
  ["lead", lead],
  ...steps.flatMap((step, i) => ["tab", "title", "text"].map((field) => [`step ${i + 1} ${field}`, step[field]])),
  ["repeat title", repeat.title],
  ["repeat text", repeat.text],
  ["curve", [curve.x, curve.y, ...curve.series].join("\n")],
];

for (const name of lessonNames) {
  const [english, korean] = await Promise.all(
    ["en", "ko"].map(async (lang) => {
      const url = pathToFileURL(join(ROOT, LESSONS, name, `text.${lang}.js`)).href;
      const lesson = (await import(url)).default;
      checkStepNumbers(name, lang, lesson);
      return new Map(lessonCopy(lesson));
    }),
  );
  if ([...english.keys()].join() !== [...korean.keys()].join()) {
    fail(`Lesson ${name}: English and Korean do not have the same steps`);
  }
  for (const [field, copy] of english) {
    const [en, ko] = [copy, korean.get(field) ?? ""].map((value) => value.replace(/<[^>]+>/g, ""));
    // "DFT" is the name of a tab in both languages, so only the running text must hold Hangul.
    if (/lead|text/.test(field)) expectBothLanguages(`Lesson ${name} ${field}`, en, ko);
    checkCopy(`Lesson ${name} ${field}, English`, en, "en");
    checkCopy(`Lesson ${name} ${field}, Korean`, ko, "ko");
  }
}

// News. A post that explains a procedure, such as recruiting, may leave the length band.
for (const { name, data, content } of readMdx("content/news")) {
  if (data.category !== "recruiting") expectWords(`${name} body`, content, 80, 140);
  checkCopy(`${name} body`, content, "en");
  for (const field of ["title", "summary"]) {
    const [english, korean] = [data[field], data[`${field}Ko`]];
    expectBothLanguages(`${name} ${field}`, english, korean);
    checkCopy(`${name} ${field}, English`, english ?? "", "en");
    checkCopy(`${name} ${field}, Korean`, korean ?? "", "ko");
  }
}

// PI biography and the site descriptions
const { pi } = await loadTs("data/people.ts");
const { siteConfig } = await loadTs("data/site-config.ts");

const biography = { en: `${pi.bio} ${pi.background}`, ko: `${pi.bioKo} ${pi.backgroundKo}` };
expectWords("PI biography", biography.en, 110, 150);
expectBothLanguages("PI biography", biography.en, biography.ko);
checkCopy("PI biography, English", plain(biography.en), "en");
checkCopy("PI biography, Korean", plain(biography.ko), "ko");

expectIdentity("PI biography", [biography.en, biography.ko, ...pi.researchInterests].join("\n"));
expectIdentity("data/site-config.ts description", siteConfig.description);
expectIdentity("Home description", `${en.site.description}\n${ko.site.description}`);
expectIdentity("Research page subtitle", `${en.topics.subtitle}\n${ko.topics.subtitle}`);

// Labels written inside components. A middle dot between two words is copy; one printed on
// its own between metadata fields ({" · "}) is layout and passes. The hero copy is settled.
const settled = ["src/components/home/HeroSection.tsx", "src/lib/renderSpecimens.ts"];

for (const entry of readdirSync(join(ROOT, "src"), { recursive: true })) {
  const path = join("src", entry);
  if (!/\.tsx?$/.test(path) || /\.test\.tsx?$/.test(path) || settled.includes(path)) continue;
  const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);

  (function visit(node) {
    let text = "";
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) text = node.text;
    if (ts.isTemplateExpression(node)) {
      text = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join("X");
    }
    if (/[\p{L}\p{N})]\s*·\s*[\p{L}\p{N}(]/u.test(text)) {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      fail(`${path}:${line}: contains a middle dot: ${text.trim()}`);
    }
    ts.forEachChild(node, visit);
  })(source);
}

if (reread.length > 0) {
  console.log("To reread (not failures):\n");
  for (const item of reread) console.log(`- ${item}`);
  console.log("");
}

if (failures.length > 0) {
  console.error("Writing validation failed:\n");
  for (const message of failures) console.error(`- ${message}`);
  process.exit(1);
}

console.log(
  `Writing validation passed: ${topics.length} research topics, ${publications.length} publication records, ` +
    `${articles.length} bilingual method articles, ${lessonNames.length} lessons, and matching locale keys.`,
);
