import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicationSummary } from "@/types/publication";
import { PublicationList } from "./PublicationList";

// Next.js renders `useSearchParams` again when the address changes, and refuses to read it while it
// writes the static HTML. The stand-in does both.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  for (const method of ["pushState", "replaceState"] as const) {
    const change = window.history[method].bind(window.history);
    window.history[method] = (...args) => {
      change(...args);
      tell();
    };
  }
  window.addEventListener("popstate", tell);
  return {
    useRouter: () => ({}),
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
          () => window.location.search,
          () => {
            throw new Error("no address in the static HTML");
          },
        ),
      ),
  };
});

const paper = (slug: string, year: number): PublicationSummary => ({
  slug,
  title: slug,
  authors: ["A. Author"],
  journal: "Journal",
  year,
  tags: [],
});

const publications = [paper("glass 2024", 2024), paper("gel 2024", 2024), paper("glass 2022", 2022)];

const list = (
  <PublicationList
    publications={publications}
    topics={[
      { id: "glass", label: "Glass" },
      { id: "gel", label: "Gel" },
    ]}
    topicsBySlug={{ "glass 2024": ["glass"], "gel 2024": ["gel"], "glass 2022": ["glass"] }}
    lang="en"
    labels={{
      title: "Publications",
      filterByTag: "Filter by topic",
      allTags: "All topics",
      readPaper: "Read the paper",
    }}
  >
    <p>Manuscripts</p>
  </PublicationList>
);

let container: HTMLDivElement;
let root: Root;

/** Opens the list at an address. */
const open = async (search: string) => {
  window.history.replaceState(null, "", `/en/publications${search}`);
  root = createRoot(container);
  await act(async () => root.render(list));
};

const buttons = (name: string) =>
  [...container.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.textContent === name);
const status = () => container.querySelector("[role=status]")!.textContent;
const listed = () => [...container.querySelectorAll("article h3")].map((h) => h.textContent);
const click = (name: string) => act(async () => buttons(name)[0].click());
const press = (el: HTMLElement, key: string) =>
  act(async () => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });

beforeEach(async () => {
  container = document.body.appendChild(document.createElement("div"));
  await open("");
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("publication list", () => {
  it("lists the papers of a chosen topic and says which one is chosen", async () => {
    expect(buttons("All topics")[0].getAttribute("aria-pressed")).toBe("true");
    await click("Glass");
    expect(listed()).toEqual(["glass 2024", "glass 2022"]);
    expect(buttons("Glass")[0].getAttribute("aria-pressed")).toBe("true");
    expect(buttons("All topics")[0].getAttribute("aria-pressed")).toBe("false");
    expect(status()).toBe("Glass, 2 papers");
  });

  it("goes back to every paper from the shelf, from the bar and with Escape", async () => {
    for (const back of [
      () => click("All topics"),
      // The bar that follows a reader on a phone holds the second one.
      () => act(async () => buttons("All topics")[1].click()),
      () => press(buttons("Gel")[0], "Escape"),
    ]) {
      await click("Gel");
      expect(listed()).toEqual(["gel 2024"]);
      await back();
      expect(listed()).toHaveLength(3);
      expect(status()).toBe("3 papers");
    }
  });

  it("keeps the topic in the address", async () => {
    await click("Glass");
    expect(window.location.search).toBe("?topic=glass");

    await act(async () => root.unmount());
    await open("?topic=glass");
    expect(listed()).toEqual(["glass 2024", "glass 2022"]);

    await click("All topics");
    expect(window.location.search).toBe("");
  });

  it("goes back to the list before the choice, at the place where it was left", async () => {
    const back = () =>
      act(async () => {
        const popped = new Promise((done) => window.addEventListener("popstate", done, { once: true }));
        window.history.back();
        await popped;
      });
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    await click("Glass");
    vi.stubGlobal("scrollY", 640);
    await click("Gel");
    expect(listed()).toEqual(["gel 2024"]);
    await back();
    expect(listed()).toEqual(["glass 2024", "glass 2022"]);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
    await back();
    expect(listed()).toHaveLength(3);
    vi.unstubAllGlobals();
    scrollTo.mockRestore();
  });

  it("lists every paper for a topic it does not have", async () => {
    await act(async () => root.unmount());
    await open("?topic=metal");
    expect(listed()).toHaveLength(3);
  });

  it("puts every paper in the static HTML", () => {
    expect(renderToString(list).match(/<article/g)).toHaveLength(3);
  });

  it("shows what follows the list only with every paper", async () => {
    expect(container.textContent).toContain("Manuscripts");
    await click("Gel");
    expect(container.textContent).not.toContain("Manuscripts");
  });

  it("brings a reader who is down in the list back to its beginning", async () => {
    const beginning = container.querySelector<HTMLElement>("[data-papers]")!;
    beginning.scrollIntoView = vi.fn();
    await click("Glass");
    expect(beginning.scrollIntoView).not.toHaveBeenCalled();
    beginning.getBoundingClientRect = () => ({ top: -900 }) as DOMRect;
    await click("Gel");
    expect(beginning.scrollIntoView).toHaveBeenCalledOnce();
  });
});
