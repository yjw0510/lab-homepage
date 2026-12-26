import { beforeEach, describe, expect, it, vi } from "vitest";
import { closeTopic, keepPanelScroll, keptPanelScroll, openTopic, switchTopic } from "./openTopic";

const PAGE = "/ko/research-topics";
const address = () => window.location.pathname + window.location.hash;

beforeEach(() => window.history.replaceState(null, "", PAGE));

describe("topic in the address", () => {
  it("adds one entry however many topics are read, and closing goes back over it", async () => {
    const before = window.history.length;
    openTopic("glass");
    expect(address()).toBe(`${PAGE}#glass`);
    switchTopic("hydrogel");
    expect(address()).toBe(`${PAGE}#hydrogel`);
    expect(window.history.length).toBe(before + 1);

    closeTopic();
    await vi.waitFor(() => expect(address()).toBe(PAGE));
  });

  it("stays on the page when the reader came straight to the address of a topic", () => {
    window.history.replaceState(null, "", `${PAGE}#glass`);
    const before = window.history.length;
    closeTopic();
    expect(address()).toBe(PAGE);
    expect(window.history.length).toBe(before);
  });

  it("keeps the scroll position of a topic until another one takes its place", () => {
    openTopic("glass");
    keepPanelScroll(640);
    expect(keptPanelScroll()).toBe(640);
    switchTopic("hydrogel");
    expect(keptPanelScroll()).toBe(0);
  });
});
