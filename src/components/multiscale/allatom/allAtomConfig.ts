"use client";

import { CHOREOGRAPHY } from "../levelData";

export type AllAtomForceFieldTerm = "Ubond" | "Uangle" | "Udihedral" | "UvdW" | "UCoul";
export type AllAtomCueFamily = "bonded" | "nonbonded";
export type AllAtomSceneKey = "A6_observables" | "A3_forcefield";

export interface AllAtomCameraState {
  zoomIndex: number;
  viewRevision: number;
}

// Step order. It has to match the sceneKey each step declares in levelData.ts, because the Mol*
// scene is chosen by `step` and the copy around it by this key.
export const ALLATOM_SCENE_KEYS: AllAtomSceneKey[] = ["A3_forcefield", "A6_observables"];

export function getAllAtomSceneKey(step: number): AllAtomSceneKey {
  const sceneKey = CHOREOGRAPHY.allatom.steps[step]?.sceneKey;
  return ALLATOM_SCENE_KEYS.includes(sceneKey as AllAtomSceneKey)
    ? (sceneKey as AllAtomSceneKey)
    : ALLATOM_SCENE_KEYS[0];
}

export function forceFieldTermFamily(term: AllAtomForceFieldTerm): AllAtomCueFamily {
  return term === "UvdW" || term === "UCoul" ? "nonbonded" : "bonded";
}
