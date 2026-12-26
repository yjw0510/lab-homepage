import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { LEVELS } from "../scrollState";
import { overviewItems } from "./overviewItems";
import { ScaleOverview } from "./ScaleOverview";

const { figure, push } = vi.hoisted(() => ({ figure: { mount: null as unknown, ready: false }, push: vi.fn() }));
vi.mock("../lesson/port/overview/ready.js", () => ({ get ready() { return figure.ready; } }));
vi.mock("../lesson/port/overview/overview.js", () => ({ get mount() { return figure.mount; } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const router = { push };

const items = overviewItems("ko");
const paths = LEVELS.map(({ id }) => `/ko/multiscale/${id}`);

let container: HTMLDivElement;
let root: Root;
let onScreen: () => void;
const show = async () => {
  await act(async () => root.render(<ThemeProvider><ScaleOverview items={items} /></ThemeProvider>));
  await act(async () => onScreen());
};
const hrefs = () => [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      onScreen = () => callback([{ isIntersecting: true }]);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("overview of the four methods", () => {
  it("links to the four methods in their order while there is no figure", async () => {
    figure.mount = null;
    figure.ready = false;
    await show();
    expect(hrefs()).toEqual(paths);
    expect(container.querySelector("img")).toBeNull();
  });

  it("gives way to the figure, follows its links inside the site and releases it", async () => {
    figure.ready = true;
    const dispose = vi.fn();
    figure.mount = vi.fn(async (host: HTMLElement, options: { items: { name: string; href: string }[] }) => {
      host.innerHTML = options.items.map(({ name, href }) => `<a href="${href}"><b>${name}</b></a>`).join("");
      return { dispose };
    });
    await show();
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(container.querySelector("ul")).toBeNull();
    });
    expect(hrefs()).toEqual(paths);
    expect(figure.mount).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ base: "/lesson/overview/", still: false }));

    await act(async () => container.querySelectorAll("b")[2].click());
    expect(push).toHaveBeenCalledWith(paths[2]);
    await act(async () => root.unmount());
    expect(dispose).toHaveBeenCalledTimes(1);
    root = createRoot(container);
  });

  it("keeps the links over their pictures when the figure fails", async () => {
    figure.ready = true;
    figure.mount = async () => { throw new Error("404"); };
    await show();
    await act(async () => {});
    expect(container.querySelectorAll("img")).toHaveLength(8);
    expect(hrefs()).toEqual(paths);
  });
});
