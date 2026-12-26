import { act } from "react";
import type { ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DftScfSlider } from "../DftScfSlider";
import { MolstarDftStage } from "../molstar/MolstarDftStage";
import { scfFrameMs } from "../molstar/scfFrameMs";
import { getScrollState } from "../scrollState";
import { MULTISCALE_MOTION } from "../visualRules";
import scf from "../../../../public/data/multiscale/dft/scf.json";

// jsdom has no WebGL, so the viewer is a stand-in and only the sequence around it runs.
vi.mock("../molstar/shared", async (original) => ({
  ...(await original<typeof import("../molstar/shared")>()),
  mountResearchPlugin: async () => ({
    plugin: {
      canvas3d: { camera: { getSnapshot: () => ({ position: [0, 0, 1], target: [0, 0, 0] }) } },
      managers: { camera: { setSnapshot: () => {} } },
      dispose: () => {},
    },
    error: null,
  }),
  commitResearchLayers: async () => {},
  applyResearchCanvasBackground: async () => {},
}));
vi.mock("../multiscaleViewRuntime", async (original) => ({
  ...(await original<typeof import("../multiscaleViewRuntime")>()),
  applyMolstarPlacement: () => null,
}));
vi.mock("../useMultiscaleCanvasColor", () => ({ useMultiscaleCanvasColor: () => 0 }));

const COUNT = scf.snapshots.length;

// The run's own labels on one triangle each, all reading the same few bytes.
const mesh = { vertexCount: 3, faceCount: 1, vertices: 0, faces: 36 };
const responses: Record<string, unknown> = {
  "molecule.json": { atoms: [[0, 0, 0], [1.4, 0, 0]], elements: ["C", "C"], bonds: [[0, 1]], bondOrders: [1] },
  "density-evolution.json": {
    finalDensity: { mesh },
    snapshots: scf.snapshots.map(({ label }) => ({ colorT: 0, label, mesh })),
  },
};

describe("the SCF sequence on the DFT stage", () => {
  let container: HTMLDivElement;
  let root: Root;
  let shown: number;
  let caption: string;

  const render = (props: Partial<ComponentProps<typeof MolstarDftStage>> = {}) =>
    act(async () => {
      root.render(
        <MolstarDftStage
          scrollState={getScrollState(0)}
          sceneKey="D4_scf"
          isMobile={false}
          hideMechanism
          reducedMotion={false}
          lang="ko"
          onScfIndexChange={(index) => { shown = index; }}
          onStatusChange={(status) => { caption = status; }}
          {...props}
        />,
      );
    });
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    vi.stubGlobal("fetch", async (url: string) => ({
      ok: true,
      json: async () => responses[url.split("/").pop() ?? ""],
      arrayBuffer: async () => new ArrayBuffer(48),
    }));
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await render({ scfPlaying: false });
    await wait(0);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("holds every update for scfFrameMs, the last one for finalStateHoldMs, and starts over", async () => {
    await render();
    for (let index = 0; index < COUNT; index += 1) {
      const hold = index === COUNT - 1 ? MULTISCALE_MOTION.finalStateHoldMs : scfFrameMs(index, COUNT);
      await wait(hold - 1);
      expect(shown).toBe(index);
      await wait(1);
      expect(shown).toBe((index + 1) % COUNT);
    }
  });

  it("stays where it was paused and carries on from there", async () => {
    await render();
    await wait(scfFrameMs(0, COUNT));
    await wait(scfFrameMs(1, COUNT));
    expect(shown).toBe(2);
    await render({ scfPlaying: false });
    await wait(10_000);
    expect(shown).toBe(2);
    await render();
    await wait(scfFrameMs(2, COUNT));
    expect(shown).toBe(3);
  });

  it("numbers each update in the caption as the slider does", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const sliderHost = document.createElement("div");
    const sliderRoot = createRoot(sliderHost);
    for (const { index } of scf.snapshots) {
      await render({ scfPlaying: false, manualSnapshotIndex: index });
      await act(async () => {
        sliderRoot.render(
          <DftScfSlider snapshots={scf.snapshots} value={shown} lang="ko" onChange={() => {}}
                        convergence={null} playing={false} />,
        );
      });
      const valueText = sliderHost.querySelector("input")?.getAttribute("aria-valuetext");
      expect(valueText?.split(",")[0]).toBe(caption);
    }
    expect(caption).toBe(`밀도 ${COUNT} / ${COUNT}`);
    await act(async () => sliderRoot.unmount());
  });
});
