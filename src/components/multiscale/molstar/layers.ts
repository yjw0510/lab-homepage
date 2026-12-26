import type {
  ResearchCylindersLayerSpec,
  ResearchLayer,
  ResearchSpheresLayerSpec,
} from "./sceneTypes";

export const isSpheresLayer = (layer: ResearchLayer): layer is ResearchSpheresLayerSpec =>
  "centers" in layer;
export const isCylindersLayer = (layer: ResearchLayer): layer is ResearchCylindersLayerSpec =>
  "starts" in layer;
export const isImpostorLayer = (layer: ResearchLayer) => isSpheresLayer(layer) || isCylindersLayer(layer);

/**
 * Bounds of what these layers paint, for framing a camera on them.
 *
 * Mol* keeps the same measurement in `canvas3d.boundingSphereVisible`, but that is a stale
 * object between its own commits: read at the moment a placement is computed it is still 0,
 * and reading it late means placing the camera twice with a visible jump. The layer list is
 * the draw list, so measure that. Centre is the midpoint of the extremes rather than a
 * centroid — a centroid weighted by primitive count sits inside whichever cluster has the
 * most atoms and leaves the frame lopsided.
 */
export function layerBounds(layers: ResearchLayer[]) {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const grow = (point: ArrayLike<number>, pad = 0) => {
    for (let axis = 0; axis < 3; axis++) {
      if (point[axis] - pad < min[axis]) min[axis] = point[axis] - pad;
      if (point[axis] + pad > max[axis]) max[axis] = point[axis] + pad;
    }
  };

  const points: Array<{ point: ArrayLike<number>; pad: number }> = [];
  for (const layer of layers) {
    // A layer faded to nothing is not painted, so it must not pull the frame.
    const alpha = layer.params?.alpha;
    if (typeof alpha === "number" && alpha < 0.02) continue;
    if (isSpheresLayer(layer)) {
      for (let i = 0; i < layer.centers.length; i += 3) {
        points.push({ point: layer.centers.subarray(i, i + 3), pad: layer.radius });
      }
      continue;
    }
    if (isCylindersLayer(layer)) {
      for (let i = 0; i < layer.starts.length; i += 3) {
        points.push({ point: layer.starts.subarray(i, i + 3), pad: layer.radius },
                    { point: layer.ends.subarray(i, i + 3), pad: layer.radius });
      }
      continue;
    }
    for (const primitive of layer.primitives) {
      switch (primitive.kind) {
        case "sphere":
          points.push({ point: primitive.center, pad: primitive.radius });
          break;
        case "cylinder":
        case "dashed-cylinder":
          points.push({ point: primitive.start, pad: 0 }, { point: primitive.end, pad: 0 });
          break;
        case "triangle":
          points.push({ point: primitive.a, pad: 0 }, { point: primitive.b, pad: 0 }, { point: primitive.c, pad: 0 });
          break;
        case "mesh":
          for (let at = 0; at < primitive.vertices.length; at += 3) {
            points.push({ point: primitive.vertices.subarray(at, at + 3), pad: 0 });
          }
          break;
      }
    }
  }
  if (!points.length) return null;
  for (const { point, pad } of points) grow(point, pad);

  const center = [0, 1, 2].map((axis) => (min[axis] + max[axis]) / 2) as [number, number, number];
  let radius = 0;
  for (const { point, pad } of points) {
    radius = Math.max(
      radius,
      Math.hypot(point[0] - center[0], point[1] - center[1], point[2] - center[2]) + pad,
    );
  }
  return { center, radius: Math.max(radius, 0.5) };
}
