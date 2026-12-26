import { StateTransforms } from "molstar/lib/mol-plugin-state/transforms.js";
import { ParamDefinition as PD } from "molstar/lib/mol-util/param-definition.js";
import { Mesh } from "molstar/lib/mol-geo/geometry/mesh/mesh.js";
import { Spheres } from "molstar/lib/mol-geo/geometry/spheres/spheres.js";
import { Cylinders } from "molstar/lib/mol-geo/geometry/cylinders/cylinders.js";
import { isCylindersLayer, isImpostorLayer, isSpheresLayer } from "./layers";
import {
  ResearchCylindersProvider3D,
  ResearchMeshProvider3D,
  ResearchSpheresProvider3D,
} from "./providers";
import type { PluginLike, ResearchLayer } from "./sceneTypes";

// Mutex to prevent concurrent tree operations (causes "Node not present" errors)
let _commitLock: Promise<void> = Promise.resolve();

function representationParams(layer: ResearchLayer) {
  const defaults = isSpheresLayer(layer) ? Spheres.Params
    : isCylindersLayer(layer) ? Cylinders.Params : Mesh.Params;
  return {
    ...PD.getDefaultValues(defaults),
    quality: "high",
    alpha: 1,
    material: { metalness: 0.04, roughness: 0.6, bumpiness: 0, ...(layer.params?.material as object) },
    emissive: 0,
    xrayShaded: false,
    transparentBackfaces: "on",
    ...(isImpostorLayer(layer) ? { sizeFactor: 1, solidInterior: true } : null),
    ...(layer.params ?? {}),
  };
}

/**
 * Rebuild the whole draw list. Every animation frame goes through here.
 *
 * Reusing the existing state nodes and only pushing new positions into them was tried, on the
 * theory that dropping and reallocating the GPU buffers each frame was the cost. It is not, and
 * it silently broke the animation: the provider mutates its object in place, so the downstream
 * representation saw an unchanged input and never recomputed the geometry. Measured on the
 * whole-cell view, the share of ink pixels that moved between two readbacks 200 ms apart went
 * from 0.84 to 0.11 while the frame counter kept reporting 40 fps, because the camera was still
 * moving. A full rebuild costs nothing here: 32-49 fps across both scenes and every viewport.
 */
export async function commitResearchLayers(plugin: PluginLike, layers: ResearchLayer[]) {
  // Wait for any in-flight commit to finish before starting a new one
  const prev = _commitLock;
  let release: () => void;
  _commitLock = new Promise<void>((r) => { release = r; });
  await prev;

  const drawn = layers.filter((l) => (isSpheresLayer(l) ? l.centers.length
    : isCylindersLayer(l) ? l.starts.length : l.primitives.length) > 0);

  try {
    await plugin.clear();
    const build = plugin.build();

    drawn.forEach((layer) => {
      const provider = build
        .toRoot()
        .apply(isSpheresLayer(layer) ? ResearchSpheresProvider3D
          : isCylindersLayer(layer) ? ResearchCylindersProvider3D : ResearchMeshProvider3D, {
          label: layer.label,
          spec: layer,
        } as never);
      provider.apply(
        StateTransforms.Representation.ShapeRepresentation3D,
        representationParams(layer) as never,
      );
    });

    await build.commit();
  } finally {
    release!();
  }
}
