import { afterEach, describe, expect, it, vi } from "vitest";
import { THEME_SCRIPT, applyTheme, readTheme } from "./theme";

const root = document.documentElement;

/** What the page looks like after `paint`, starting from bare markup. */
function painted(paint: () => void) {
  root.className = "";
  root.style.colorScheme = "";
  paint();
  return { dark: root.classList.contains("dark"), colorScheme: root.style.colorScheme };
}

afterEach(() => vi.unstubAllGlobals());

describe("theme before and after hydration", () => {
  it.each([
    ["nothing stored", () => null, "dark"],
    ["light", () => "light", "light"],
    ["dark", () => "dark", "dark"],
    ["an unknown value", () => "sepia", "dark"],
    ["blocked storage", () => { throw new Error("blocked"); }, "dark"],
  ])("agree on %s", (_, getItem, theme) => {
    vi.stubGlobal("localStorage", { getItem });
    const expected = { dark: theme === "dark", colorScheme: theme };
    expect(painted(() => new Function(THEME_SCRIPT)())).toEqual(expected);
    expect(painted(() => applyTheme(readTheme()))).toEqual(expected);
  });
});
