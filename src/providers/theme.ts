export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/** Dark unless the visitor has chosen light here before. The OS preference is deliberately not
 *  consulted: these pages are mostly dark 3D scenes. */
export function readTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

/** `applyTheme(readTheme())` as a script that blocks the first paint. If the two ever disagreed,
 *  the page would paint in one theme and flip to the other at hydration. theme.test.ts holds them
 *  equal. */
export const THEME_SCRIPT = `
(function () {
  var theme = "dark";
  try {
    if (localStorage.getItem("${THEME_STORAGE_KEY}") === "light") theme = "light";
  } catch (error) {}
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
})();
`;
