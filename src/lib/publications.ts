import fs from "fs";
import path from "path";
import { cache } from "react";
import matter from "gray-matter";
import type { Publication, PublicationSummary } from "@/types/publication";

const PUBLICATIONS_DIR = path.join(process.cwd(), "content", "publications");
const IMPACT_FACTORS_PATH = path.join(
  process.cwd(),
  "data",
  "impact-factors.json"
);

/**
 * Load impact factors from data/impact-factors.json if it exists.
 * Returns a map of normalized journal name → impact factor.
 */
function loadImpactFactors(): Record<string, number> {
  try {
    if (!fs.existsSync(IMPACT_FACTORS_PATH)) return {};
    const raw = fs.readFileSync(IMPACT_FACTORS_PATH, "utf-8");
    const data = JSON.parse(raw);
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(data)) {
      const entry = value as { impactFactor?: number };
      if (entry.impactFactor) {
        result[key.toUpperCase()] = entry.impactFactor;
      }
    }
    return result;
  } catch {
    return {};
  }
}

const impactFactors = loadImpactFactors();

function lookupImpactFactor(journal: string): number | undefined {
  const normalized = journal
    .trim()
    .toUpperCase()
    .replace(/[.\-&]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return impactFactors[normalized];
}

/** Reads and sorts every paper. `cache` keeps the result for one render, so the list, the year
 *  counts and a single paper on the same page come from one read. */
const readPublications = cache((): Publication[] => {
  if (!fs.existsSync(PUBLICATIONS_DIR)) return [];

  const files = fs.readdirSync(PUBLICATIONS_DIR);

  return files
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => {
      const { data } = matter(fs.readFileSync(path.join(PUBLICATIONS_DIR, file), "utf-8"));

      return {
        slug: file.replace(".mdx", ""),
        title: data.title || "",
        authors: data.authors || [],
        firstAuthors: data.firstAuthors,
        correspondingAuthors: data.correspondingAuthors,
        journal: data.journal || "",
        year: data.year || 0,
        // An unquoted YAML date parses as a Date, which would not sort as a string.
        date: data.date instanceof Date ? data.date.toISOString().slice(0, 10) : data.date,
        volume: data.volume,
        issue: data.issue,
        pages: data.pages,
        doi: data.doi,
        tags: data.tags || [],
        featured: data.featured || false,
        impactFactor: data.impactFactor ?? lookupImpactFactor(data.journal || ""),
        coverImage: data.coverImage,
      };
    })
    // Volume year first, then the online date within it, newest first; an undated paper counts
    // as the year's newest. The slug breaks remaining ties, because readdir order is
    // filesystem-dependent and the deploy build could otherwise order a year differently.
    .sort(
      (a, b) =>
        b.year - a.year ||
        (b.date ?? `${b.year}-12-31`).localeCompare(a.date ?? `${a.year}-12-31`) ||
        a.slug.localeCompare(b.slug),
    );
});

/** Every paper, newest first, with the fields a list shows. Safe to pass to a client component. */
export function getAllPublications(): PublicationSummary[] {
  return readPublications().map((p) => ({
    slug: p.slug,
    title: p.title,
    authors: p.authors,
    firstAuthors: p.firstAuthors,
    correspondingAuthors: p.correspondingAuthors,
    journal: p.journal,
    year: p.year,
    date: p.date,
    volume: p.volume,
    issue: p.issue,
    pages: p.pages,
    doi: p.doi,
    tags: p.tags,
    featured: p.featured,
  }));
}

export function getPublication(slug: string): Publication | undefined {
  return readPublications().find((p) => p.slug === slug);
}

export function getRecentPublications(count = 3): PublicationSummary[] {
  return getAllPublications().slice(0, count);
}
