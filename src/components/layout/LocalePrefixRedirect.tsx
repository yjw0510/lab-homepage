"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/basePath";

/**
 * Mounted on the 404 only. A path with no locale segment, such as /people, is sent to its English
 * page by the same rule as the root redirect. A trailing slash is dropped, because the export has
 * `ko/news.html` and no `ko/news/index.html`. A path that starts with a locale and has no trailing
 * slash is left alone, so a page that does not exist stops here once instead of looping.
 */
export function LocalePrefixRedirect() {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    const path =
      BASE_PATH && pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) : pathname;
    const page = path.replace(/\/+$/, "");
    const first = page.split("/")[1];
    const localized = first === "en" || first === "ko";
    if (localized && page === path) return;
    window.location.replace(`${BASE_PATH}${localized ? "" : "/en"}${page}${search}${hash}`);
  }, []);

  return null;
}
