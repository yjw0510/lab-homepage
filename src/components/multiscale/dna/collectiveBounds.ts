/** Where the painted cloud sits: the midpoint of its extremes and the farthest bead from it. */
export interface CollectiveBounds {
  center: [number, number, number];
  radius: number;
}

/** `positions` holds xyz triples, `count` of them. */
export function measureCollectiveBounds(positions: Float32Array, count: number): CollectiveBounds {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    for (let d = 0; d < 3; d++) {
      lo[d] = Math.min(lo[d], positions[3 * i + d]);
      hi[d] = Math.max(hi[d], positions[3 * i + d]);
    }
  }
  const center: [number, number, number] = [
    (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2,
  ];
  let radius = 0;
  for (let i = 0; i < count; i++) {
    radius = Math.max(radius, Math.hypot(
      positions[3 * i] - center[0], positions[3 * i + 1] - center[1], positions[3 * i + 2] - center[2],
    ));
  }
  return { center, radius };
}
