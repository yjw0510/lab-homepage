import { PluginCommands } from "molstar/lib/mol-plugin/commands.js";
import { Color } from "molstar/lib/mol-util/color/color.js";
import { Binding } from "molstar/lib/mol-util/binding.js";
import { Vec3 } from "molstar/lib/mol-math/linear-algebra.js";
import { BACKGROUND } from "./appearance";
import type { ColorValue, PluginLike } from "./sceneTypes";

interface CanvasSettingsProps {
  renderer: {
    backgroundColor: ColorValue;
    pickingAlphaThreshold: number;
    ambientIntensity?: number;
  };
  postprocessing: {
    occlusion?: { name: string; params?: Record<string, unknown> };
    outline?: { name: string; params?: Record<string, unknown> };
    shadow?: { name: string; params?: Record<string, unknown> };
    antialiasing?: { name: string };
    sharpening?: { name: string; params?: Record<string, unknown> };
  };
  transparency: string;
  camera: {
    manualReset: boolean;
  };
  trackball: {
    bindings: Record<string, unknown>;
    zoomSpeed: number;
    rotateSpeed: number;
    animate: { name: string; params: Record<string, unknown> };
    autoAdjustMinMaxDistance: { name: string; params: Record<string, unknown> };
  };
}

// Cap on how much the drawing buffer oversamples CSS pixels. Mol*'s default
// `auto` resolution renders mobile canvases at pixelScale/devicePixelRatio,
// which collapses the backing store to CSS resolution (≈1× on a DPR-3 phone)
// and upscales it — the source of the blurry molecule renders. We force
// `native` mode and pick a pixelScale so the backing store is DPR × css,
// clamped to this multiple so a DPR-3 phone stays at 2× rather than 3×.
const RESEARCH_MAX_OVERSAMPLE = 2;

export function researchPixelScale() {
  if (typeof window === "undefined") return 1;
  const dpr = window.devicePixelRatio || 1;
  return Math.min(dpr, RESEARCH_MAX_OVERSAMPLE) / dpr;
}

/**
 * Screen-space ambient occlusion and a depth outline, the two passes that separate a Mol*
 * gallery render from a flat pile of spheres. Off by default: the schematic stages draw a few
 * dozen well-separated primitives where occlusion has nothing to darken and an outline only
 * adds noise. They earn their cost on a condensed-phase box, where the crevices between ten
 * thousand atoms are the entire sense of depth.
 *
 * Mol* takes the occlusion radius as an exponent, `2^radius`, in scene units. Scene units here
 * are nanometres, so its default of 5 would sample 32 nm across a 5 nm cell and shade nothing.
 * 0 is the parameter's floor and gives 1 nm, about six atom radii.
 */
const CINEMATIC_POSTPROCESSING = {
  occlusion: {
    name: "on",
    params: {
      samples: 16,
      multiScale: { name: "off", params: {} },
      radius: 0,
      bias: 0.9,
      blurKernelSize: 11,
      blurDepthBias: 0.5,
      resolutionScale: 0.5,
      color: Color.fromHexStyle("#000000"),
      transparentThreshold: 0.4,
    },
  },
  outline: {
    name: "on",
    params: {
      scale: 1,
      threshold: 0.15,
      color: Color.fromHexStyle("#000000"),
      includeTransparent: false,
    },
  },
  // Contact shadows. Mol* has no path tracer, so this ray-marched pass is the closest thing to
  // real light transport it offers, and on a packed cell it is what puts atoms behind other
  // atoms rather than beside them. maxDistance is in scene units, so it is set to a few atom
  // radii; at Mol*'s default of 3 it would march across the whole 4.8 nm box and flatten out.
  shadow: { name: "on", params: { steps: 1, maxDistance: 0.6, tolerance: 1.0 } },
  sharpening: { name: "on", params: { sharpness: 0.5, denoise: true } },
} as const;

export async function applyResearchCanvasSettings(
  plugin: PluginLike,
  autoRotate: boolean,
  backgroundColor = BACKGROUND,
  cinematic = false,
) {
  await PluginCommands.Canvas3D.SetSettings(plugin, {
    settings: (props) => {
      const canvasProps = props as unknown as CanvasSettingsProps;
      canvasProps.renderer.backgroundColor = backgroundColor;
      canvasProps.renderer.pickingAlphaThreshold = 0.05;
      // Mol* re-frames the camera onto the visible scene bounding sphere after any commit
      // that grows it, which on an animating trajectory is most of them. It overwrote every
      // placement this app computes: the force-field page asked for a camera distance of
      // 8.35 and ended up at 20.63, so the whole view schedule — padding, targetOccupancy,
      // the zoom ladder — was configuration nothing read. Own the camera: each stage places it
      // itself, and only the reader's drags and the camera buttons move it after that.
      canvasProps.camera.manualReset = true;
      canvasProps.postprocessing ??= {};
      if (cinematic) {
        Object.assign(canvasProps.postprocessing, structuredClone(CINEMATIC_POSTPROCESSING));
        canvasProps.renderer.ambientIntensity = 0.75;
      } else {
        if (canvasProps.postprocessing.occlusion) canvasProps.postprocessing.occlusion.name = "off";
        if (canvasProps.postprocessing.outline) canvasProps.postprocessing.outline.name = "off";
      }
      if (!cinematic && canvasProps.postprocessing.shadow) canvasProps.postprocessing.shadow.name = "off";
      if (canvasProps.postprocessing.antialiasing) canvasProps.postprocessing.antialiasing.name = "smaa";
      canvasProps.transparency = "wboit";
      canvasProps.trackball.bindings = {
        ...canvasProps.trackball.bindings,
        scrollZoom: Binding.Empty,
        scrollFocus: Binding.Empty,
        scrollFocusZoom: Binding.Empty,
      };
      // How close the controls let the camera get, as a share of the scene rather than an
      // absolute. Mol* ships minDistanceFactor 0 and minDistancePadding 5, which is 5 of
      // whatever unit the scene happens to use. The electrolyte tier is in nanometres at a
      // radius of 0.72, so that floor is seven times the whole scene: zooming in shrank the clip
      // radius from 0.719 to 0.338 while the camera distance stayed pinned at exactly 5, and the
      // page zoomed out instead of in as the closing clip planes ate the surrounding molecules.
      canvasProps.trackball.autoAdjustMinMaxDistance = {
        name: "on",
        params: { minDistanceFactor: 0.2, minDistancePadding: 0,
                  maxDistanceFactor: 10, maxDistanceMin: 0 },
      };
      canvasProps.trackball.zoomSpeed = 4;
      canvasProps.trackball.rotateSpeed = 3.5;
      canvasProps.trackball.animate = autoRotate
        ? { name: "spin", params: { speed: 0.06, axis: Vec3.create(0, -1, 0) } }
        : { name: "off", params: {} };
    },
  });
}

export function applyResearchCanvasBackground(plugin: PluginLike, backgroundColor: string) {
  return PluginCommands.Canvas3D.SetSettings(plugin, {
    settings: (props) => {
      const canvasProps = props as unknown as CanvasSettingsProps;
      canvasProps.renderer.backgroundColor = Color.fromHexStyle(backgroundColor);
    },
  });
}
