import { afterEach, describe, expect, it, vi } from "vitest";
import { WHITE } from "../molstar/appearance";
import { commitResearchLayers } from "../molstar/shared";
import type { PluginLike, ResearchLayer } from "../molstar/sceneTypes";

const PROVIDER_KEYS = [
  "__labHomepageResearchMeshProvider3D__",
  "__labHomepageResearchCylindersProvider3D__",
  "__labHomepageResearchSpheresProvider3D__",
] as const;
const provider = (key: string) =>
  (globalThis as unknown as Record<string, { definition: { name: string } }>)[key];

const LAYERS: ResearchLayer[] = [
  { label: "mesh", primitives: [{ kind: "sphere", center: [0, 0, 0], radius: 1, color: WHITE }] },
  { label: "empty", primitives: [] },
  { label: "spheres", centers: new Float32Array(3), radius: 1, color: WHITE },
  { label: "cylinders", starts: new Float32Array(3), ends: new Float32Array(3), radius: 1, color: WHITE },
];

/** Records the order Mol* is driven in, and yields inside each step so an overlap would show. */
function fakePlugin(name: string, log: string[], failOn?: "clear" | "commit") {
  const step = async (what: "clear" | "commit") => {
    log.push(`${name}:${what}`);
    await new Promise((resolve) => setTimeout(resolve, 1));
    if (failOn === what) throw new Error(`${name} failed`);
    log.push(`${name}:${what} done`);
  };
  return {
    clear: () => step("clear"),
    build: () => ({
      toRoot: () => ({
        apply: (transformer: { definition: { name: string } }, params: { label: string }) => {
          log.push(`${name}:${params.label} -> ${transformer.definition.name}`);
          return { apply: () => undefined };
        },
      }),
      commit: () => step("commit"),
    }),
  } as unknown as PluginLike;
}

const steps = (log: string[]) => log.filter((entry) => !entry.includes("->"));

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("research providers", () => {
  it("registers mesh, cylinders and spheres in that order", () => {
    const registered = Object.keys(globalThis).filter((key) => key.startsWith("__labHomepageResearch"));
    expect(registered).toEqual([...PROVIDER_KEYS]);
    expect(PROVIDER_KEYS.map((key) => provider(key).definition.name)).toEqual([
      "multiscale-mesh-provider-3d",
      "multiscale-cylinders-provider-3d",
      "multiscale-spheres-provider-3d",
    ]);
  });

  it("reuses the registered providers when the module is evaluated again", async () => {
    const before = PROVIDER_KEYS.map(provider);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.resetModules();
    const again = await import("../molstar/providers");
    expect(PROVIDER_KEYS.map(provider)).toEqual(before);
    expect(again.ResearchMeshProvider3D).toBe(before[0]);
    expect(again.ResearchCylindersProvider3D).toBe(before[1]);
    expect(again.ResearchSpheresProvider3D).toBe(before[2]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("commitResearchLayers", () => {
  it("draws each layer with the provider for its kind and leaves empty ones out", async () => {
    const log: string[] = [];
    await commitResearchLayers(fakePlugin("a", log), LAYERS);
    expect(log.filter((entry) => entry.includes("->"))).toEqual([
      "a:mesh -> multiscale-mesh-provider-3d",
      "a:spheres -> multiscale-spheres-provider-3d",
      "a:cylinders -> multiscale-cylinders-provider-3d",
    ]);
  });

  it("runs overlapping commits one at a time, in call order, across plugins", async () => {
    const log: string[] = [];
    const a = fakePlugin("a", log);
    const b = fakePlugin("b", log);
    await Promise.all([
      commitResearchLayers(a, LAYERS),
      commitResearchLayers(b, LAYERS),
      commitResearchLayers(a, LAYERS),
    ]);
    const run = (name: string) =>
      ["clear", "clear done", "commit", "commit done"].map((what) => `${name}:${what}`);
    expect(steps(log)).toEqual([...run("a"), ...run("b"), ...run("a")]);
  });

  it.each(["clear", "commit"] as const)("lets the next commit in after a failed %s", async (failOn) => {
    const log: string[] = [];
    const failed = commitResearchLayers(fakePlugin("a", log, failOn), LAYERS);
    const next = commitResearchLayers(fakePlugin("b", log), LAYERS);
    await expect(failed).rejects.toThrow("a failed");
    await next;
    expect(steps(log).slice(-4)).toEqual(["b:clear", "b:clear done", "b:commit", "b:commit done"]);
  });
});
