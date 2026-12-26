import { useSyncExternalStore } from "react";

/** The panel of a topic is open while the address ends in the topic's id, as in `#glass`. Back then
 *  closes it, the address can be shared, and coming back from a paper opens it again. */

/** What the panel leaves on its history entry, beside the state that Next.js keeps there. */
interface PanelEntry {
  /** The panel added this entry, so Back leads to the page without the panel. */
  opened?: boolean;
  /** Where the panel was scrolled to when the reader left for a paper. */
  scrollTop?: number;
}

const entry = (): PanelEntry => window.history.state?.topicPanel ?? {};

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("hashchange", onChange);
  };
};

/** The topic id in the address, or an empty string. */
export function useTopicInAddress(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
}

function write(method: "pushState" | "replaceState", url: string, topicPanel: PanelEntry) {
  window.history[method]({ topicPanel }, "", url);
  // The browser reports only the changes it makes itself.
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function openTopic(id: string) {
  write("pushState", `#${id}`, { opened: true });
}

/** Another topic in the same panel takes over the entry, so that one Back still closes the panel. */
export function switchTopic(id: string) {
  write("replaceState", `#${id}`, { opened: entry().opened });
}

export function dropTopic() {
  if (window.location.hash) {
    write("replaceState", window.location.pathname + window.location.search, {});
  }
}

export function closeTopic() {
  // A reader who came straight to the address of a topic has no page without the panel behind them.
  if (window.location.hash && entry().opened) window.history.back();
  else dropTopic();
}

export function keepPanelScroll(scrollTop: number) {
  window.history.replaceState({ topicPanel: { ...entry(), scrollTop } }, "");
}

export function keptPanelScroll(): number {
  return entry().scrollTop ?? 0;
}
