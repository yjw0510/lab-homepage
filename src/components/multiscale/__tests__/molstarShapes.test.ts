import { describe, expect, it } from "vitest";
import { WHITE, valueColor } from "../molstar/appearance";
import { createShapeFromLayer } from "../molstar/shapes";
import type { MeshPrimitive } from "../molstar/sceneTypes";

const SCALE = { knee: 1, norm: Math.asinh(100), amp: 1 };

/** One flat triangle whose corner values make the value at (x, y) equal to 10x + 100y. */
function triangle(extra: Partial<MeshPrimitive> = {}) {
  const shape = createShapeFromLayer({
    label: "surface",
    primitives: [{
      kind: "mesh",
      vertices: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      faces: new Uint32Array([0, 1, 2]),
      color: WHITE,
      values: new Float32Array([0, 10, 100]),
      valueScale: SCALE,
      subdivide: 2,
      ...extra,
    }],
  });
  const { vertexBuffer, groupBuffer, normalBuffer, vertexCount } = shape.geometry;
  return Array.from({ length: vertexCount }, (_, index) => ({
    x: vertexBuffer.ref.value[index * 3],
    y: vertexBuffer.ref.value[index * 3 + 1],
    normalZ: normalBuffer.ref.value[index * 3 + 2],
    color: shape.getColor(groupBuffer.ref.value[index], 0),
  }));
}

describe("createShapeFromLayer", () => {
  it("hands the interpolated values out in the order pnSubdivide lays down its vertices", () => {
    const expected = [0, 5, 10, 50, 55, 100].map((value) => valueColor(value, SCALE));
    // Six different colours, or two vertices could swap without the comparison noticing.
    expect(new Set(expected).size).toBe(6);
    expect(triangle().map((vertex) => vertex.color)).toEqual(expected);
  });

  it("paints every curved vertex with the value that belongs at its position", () => {
    for (const level of [1, 2, 3, 5]) {
      const vertices = triangle({ subdivide: level });
      expect(vertices).toHaveLength(((level + 1) * (level + 2)) / 2);
      for (const { x, y, color } of vertices) {
        expect(color).toBe(valueColor(Math.fround(10 * x + 100 * y), SCALE));
      }
    }
  });

  it("gives the back face the same colours and the opposite normals", () => {
    const vertices = triangle({ doubleSided: true });
    const front = vertices.slice(0, 6);
    const back = vertices.slice(6);
    expect(back.map((vertex) => vertex.color)).toEqual(front.map((vertex) => vertex.color));
    expect(front.every((vertex) => vertex.normalZ === 1)).toBe(true);
    expect(back.every((vertex) => vertex.normalZ === -1)).toBe(true);
  });

  it("falls back to the primitive's own colour when there are no values", () => {
    expect(triangle({ values: undefined }).every((vertex) => vertex.color === WHITE)).toBe(true);
  });
});
