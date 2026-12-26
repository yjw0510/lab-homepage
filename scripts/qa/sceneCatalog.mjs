// The scenes, screen sizes and routes that the capture and check scripts share.
//
// Scene order and keys are those of CHOREOGRAPHY in src/components/multiscale/levelData.ts.
// src/components/multiscale/consistency.test.ts fails when the two differ.

export const SCENES = [
  { key: "D4_scf", level: "dft", step: 0 },
  { key: "D6_outputs", level: "dft", step: 1 },
  // `molstarViewports` names the panels that mount Mol*. The other panels are SVG, so waiting
  // for a viewport in them never ends.
  { key: "L1_why", level: "mlff", step: 0, molstarViewports: ["dataset"] },
  { key: "L5_energy_force", level: "mlff", step: 1, molstarViewports: ["local", "forces"] },
  { key: "A3_forcefield", level: "allatom", step: 0 },
  { key: "A6_observables", level: "allatom", step: 1 },
  { key: "M2_mapping", level: "meso", step: 0 },
  { key: "M5_collective", level: "meso", step: 1 },
];

export const VIEWPORTS = {
  mobile: { width: 390, height: 844 },
  mobileLarge: { width: 430, height: 932 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1280, height: 800 },
  desktop: { width: 1440, height: 900 },
  desktopTall: { width: 1440, height: 1024 },
  wide: { width: 1728, height: 1080 },
  ultrawide: { width: 2560, height: 1440 },
};

/** The page that holds all eight scenes. Every route here takes a `/ko` or `/en` prefix. */
export const INSTRUMENT_ROUTE = "/multiscale";

export const CONTENT_ROUTES = [
  "", "/people", "/publications", "/research-topics", "/news", "/funding", "/contact",
  "/multiscale/dft", "/multiscale/mlff", "/multiscale/allatom", "/multiscale/meso",
  "/publications/2025-acetic-acid-scw-mlip",
];

/** The part of a capture's file name that stands for its route. */
export const routeSlug = (route) => (route || "/home").slice(1).replaceAll("/", "_");
