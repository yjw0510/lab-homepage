import type { LevelId } from "../scrollState";
import type { Kit, LessonScene } from "./types";

/** Folder of each lesson under public/lesson and in ./port. */
export const LESSON_DATA: Record<LevelId, string> = { dft: "dft", mlff: "mlff", allatom: "md", meso: "meso" };

export const LESSON_NAME: Record<LevelId, Record<"en" | "ko", string>> = {
  dft: { en: "DFT", ko: "DFT" },
  mlff: { en: "MLFF", ko: "MLFF" },
  allatom: { en: "All-atom MD", ko: "전원자 MD" },
  meso: { en: "Mesoscale", ko: "메조스케일" },
};

/** Three.js and the scenes come only through these imports, so no page downloads them before a
 *  lesson on it is about to be drawn. */
export const loadKit = (): Promise<Kit> => import("./port/kit.js") as Promise<unknown> as Promise<Kit>;

const scene = (load: Promise<{ default: unknown }>) => load.then((module) => module.default as LessonScene);
export const loadScene: Record<LevelId, () => Promise<LessonScene>> = {
  dft: () => scene(import("./port/dft/scene.js")),
  mlff: () => scene(import("./port/mlff/scene.js")),
  allatom: () => scene(import("./port/md/scene.js")),
  meso: () => scene(import("./port/meso/scene.js")),
};
