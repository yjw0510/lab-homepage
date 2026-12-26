import type { MetadataRoute } from "next";
import { getAllMultiscaleAreas } from "@/lib/multiscale";
import { getAllPublications } from "@/lib/publications";
import { navigation } from "../../data/navigation";
import { siteConfig } from "../../data/site-config";
import { locales } from "./[lang]/dictionaries";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  // The multiscale tab shows the first method, which is listed under its own address.
  const staticRoutes = navigation
    .filter(({ href }) => href !== "/multiscale")
    .map(({ href }) => (href === "/" ? "" : href));

  const multiscaleSlugs = getAllMultiscaleAreas().map(
    (area) => `/multiscale/${area.slug}`
  );
  const publicationSlugs = getAllPublications().map(
    (pub) => `/publications/${pub.slug}`
  );

  const allRoutes = [...staticRoutes, ...multiscaleSlugs, ...publicationSlugs];

  // Each entry names both language versions (itself included), which is how search engines
  // learn that /en/x and /ko/x are one page.
  return locales.flatMap((lang) =>
    allRoutes.map((route) => ({
      url: `${siteConfig.url}/${lang}${route}`,
      lastModified: new Date(),
      alternates: {
        languages: {
          ...Object.fromEntries(locales.map((l) => [l, `${siteConfig.url}/${l}${route}`])),
          // "/" redirects to English, so English is the fallback for other languages.
          "x-default": `${siteConfig.url}/en${route}`,
        },
      },
    }))
  );
}
