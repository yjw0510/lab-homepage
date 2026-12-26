/** The stage and its scenes stay in plain JavaScript, ported from the workspace. Three.js and the
 *  scenes come only through these imports, so nothing is downloaded before a topic is opened. */

export interface StageText {
  hand?: { label: string; symbol?: string };
  /** HTML in `text`, MathML in `math`. */
  scenes: { title: string; text: string; math?: string }[];
}

export interface MountedStage {
  stop(): void;
  dispose(): void;
}

interface Stage {
  mount(
    root: HTMLElement,
    options: { scene: unknown; text: StageText; base: string; lang: string; dark: boolean; cover: string | null; still: boolean },
  ): Promise<MountedStage>;
}

type Module = Promise<{ default: unknown }>;
type Loader = { scene: () => Module; ko: () => Module; en: () => Module };

const LOADERS: Record<string, Loader> = {
  "self-assembly": {
    scene: () => import("./port/self-assembly/scene.js"),
    ko: () => import("./port/self-assembly/text.ko.js"),
    en: () => import("./port/self-assembly/text.en.js"),
  },
  depletion: {
    scene: () => import("./port/depletion/scene.js"),
    ko: () => import("./port/depletion/text.ko.js"),
    en: () => import("./port/depletion/text.en.js"),
  },
  hydrogel: {
    scene: () => import("./port/hydrogel/scene.js"),
    ko: () => import("./port/hydrogel/text.ko.js"),
    en: () => import("./port/hydrogel/text.en.js"),
  },
  percolation: {
    scene: () => import("./port/percolation/scene.js"),
    ko: () => import("./port/percolation/text.ko.js"),
    en: () => import("./port/percolation/text.en.js"),
  },
  glass: {
    scene: () => import("./port/glass/scene.js"),
    ko: () => import("./port/glass/text.ko.js"),
    en: () => import("./port/glass/text.en.js"),
  },
  "aqueous-solution": {
    scene: () => import("./port/aqueous-solution/scene.js"),
    ko: () => import("./port/aqueous-solution/text.ko.js"),
    en: () => import("./port/aqueous-solution/text.en.js"),
  },
  "reaction-mlff": {
    scene: () => import("./port/reaction-mlff/scene.js"),
    ko: () => import("./port/reaction-mlff/text.ko.js"),
    en: () => import("./port/reaction-mlff/text.en.js"),
  },
  future: {
    scene: () => import("./port/future/scene.js"),
    ko: () => import("./port/future/text.ko.js"),
    en: () => import("./port/future/text.en.js"),
  },
};

export async function loadStage(id: string, lang: string) {
  const loader = LOADERS[id];
  const [stage, scene, text] = await Promise.all([
    import("./port/stage.js") as Promise<unknown> as Promise<Stage>,
    loader.scene(),
    lang === "ko" ? loader.ko() : loader.en(),
  ]);
  return { mount: stage.mount, scene: scene.default, text: text.default as StageText };
}
