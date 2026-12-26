import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "@/providers/ThemeProvider";
import { Lesson } from "./Lesson";
import { LESSON_TEXT } from "./texts";

const { mount } = vi.hoisted(() => ({ mount: vi.fn() }));
vi.mock("./lessons", async (original) => ({
  ...(await original<typeof import("./lessons")>()),
  loadKit: async () => ({ mount }),
  loadScene: { dft: async () => ({ loop: [4, 1], views: [] }) },
}));

const text = LESSON_TEXT.dft.ko;

let container: HTMLDivElement;
let root: Root;
let onScreen: () => void;

const buttons = () => [...container.querySelectorAll("button")];
const button = (name: string) => buttons().find((b) => b.textContent?.endsWith(name))!;
const step = (i: number) => button(text.steps[i].tab);
const click = (target: HTMLElement) => act(async () => target.click());
const still = () => container.querySelector(".lesson-still");
const scroll = () => act(async () => onScreen());
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {});
    check();
  });

const mounted = (seat = 0, moving = true) => ({ state: { seat, moving }, visit: vi.fn(), stop: vi.fn(), dispose: vi.fn() });

function ThemeButton() {
  const { theme, setTheme } = useTheme();
  return <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>theme</button>;
}
const show = () =>
  act(async () =>
    root.render(
      <ThemeProvider>
        <ThemeButton />
        <Lesson tier="dft" lang="ko" text={text} />
      </ThemeProvider>,
    ),
  );

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      onScreen = () => callback([{ isIntersecting: true }]);
    }
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ getExtension: () => null } as never);
  mount.mockReset();
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("lesson on a page", () => {
  it("waits until it is on screen, then puts the stage in the place of the still", async () => {
    mount.mockResolvedValue(mounted());
    await show();
    expect(container.querySelector("h1")).toHaveTextContent(text.title);
    expect(mount).not.toHaveBeenCalled();
    await scroll();
    await until(() => expect(still()).toBeNull());
    expect(mount).toHaveBeenCalledTimes(1);
    expect(mount.mock.calls[0][1]).toMatchObject({ base: "/lesson/dft/", lang: "ko", dark: true });
  });

  it("opens the stage at the step picked on the still, and adds nothing to the history", async () => {
    const lesson = mounted();
    mount.mockResolvedValue(lesson);
    await show();
    const before = window.history.length;
    await click(step(2));
    expect(step(2)).toHaveAttribute("aria-current", "step");
    await scroll();
    await until(() => expect(still()).toBeNull());
    expect(lesson.visit).toHaveBeenCalledWith(2);
    expect(window.history.length).toBe(before);
  });

  it("releases the stage when the page goes, also when the page goes while it loads", async () => {
    const lesson = mounted();
    mount.mockResolvedValue(lesson);
    await show();
    await scroll();
    await until(() => expect(still()).toBeNull());
    await act(async () => root.unmount());
    expect(lesson.dispose).toHaveBeenCalledTimes(1);

    const late = mounted();
    let arrive = () => {};
    mount.mockReturnValue(new Promise((done) => { arrive = () => done(late); }));
    root = createRoot(container);
    await show();
    await scroll();
    await until(() => expect(mount).toHaveBeenCalledTimes(2));
    await act(async () => root.unmount());
    arrive();
    await until(() => expect(late.dispose).toHaveBeenCalledTimes(1));
  });

  it("comes back to the same place after a change of theme, stopped if it was stopped", async () => {
    const first = mounted(4, false);
    const second = mounted();
    mount.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await show();
    await scroll();
    await until(() => expect(still()).toBeNull());
    await click(button("theme"));
    await scroll();
    await until(() => expect(second.visit).toHaveBeenCalledWith(4));
    expect(second.stop).toHaveBeenCalledTimes(1);
    expect(first.stop).not.toHaveBeenCalled();
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(mount.mock.calls[1][1]).toMatchObject({ dark: false });
  });

  it("keeps the still and its steps when the data does not arrive, and tries again on request", async () => {
    mount.mockRejectedValueOnce(new Error("404")).mockResolvedValueOnce(mounted());
    await show();
    await scroll();
    await until(() => expect(button("다시 불러오기")).toBeDefined());
    const again = button("다시 불러오기");
    await click(step(3));
    expect(step(3)).toHaveAttribute("aria-current", "step");
    await click(again);
    await scroll();
    await until(() => expect(still()).toBeNull());
  });

  it("downloads nothing without WebGL 2 and leaves the still", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    await show();
    await scroll();
    // The room kept for the curve goes once no stage is coming.
    await until(() => expect(still()?.querySelector(".curve")).toBeNull());
    expect(mount).not.toHaveBeenCalled();
    expect(container.querySelector("[role=alert]")).toBeNull();

    // The six seats in order: the repeat comes between steps 4 and 5.
    const told = () => container.querySelector(".detail .on h2")?.textContent;
    const order = [told()];
    const { steps, repeat } = text;
    const names = [...steps.slice(1, 4).map(({ tab }) => tab), "반복 계산", steps[4].tab];
    // The names stand twice, on the stage and beside it. Either one opens the seat.
    for (const name of names) {
      await click(button(name));
      order.push(told());
    }
    expect(order).toEqual([...steps.slice(0, 4), repeat, steps[4]].map(({ title }) => title));
    await click(button(steps[0].tab));
    expect(told()).toBe(steps[0].title);
  });
});
