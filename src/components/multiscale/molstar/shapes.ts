import { Mesh } from "molstar/lib/mol-geo/geometry/mesh/mesh.js";
import { Spheres } from "molstar/lib/mol-geo/geometry/spheres/spheres.js";
import { CylindersBuilder } from "molstar/lib/mol-geo/geometry/cylinders/cylinders-builder.js";
import { MeshBuilder } from "molstar/lib/mol-geo/geometry/mesh/mesh-builder.js";
import { addSphere } from "molstar/lib/mol-geo/geometry/mesh/builder/sphere.js";
import { addCylinder, addSimpleCylinder, addFixedCountDashedCylinder } from "molstar/lib/mol-geo/geometry/mesh/builder/cylinder.js";
import { Shape } from "molstar/lib/mol-model/shape.js";
import { Vec3 } from "molstar/lib/mol-math/linear-algebra.js";
import { ChunkedArray } from "molstar/lib/mol-data/util.js";
import { pnSubdivide } from "../pnTriangles";
import { WHITE, valueColor } from "./appearance";
import type {
  ColorValue,
  ResearchCylindersLayerSpec,
  ResearchLayerSpec,
  ResearchSpheresLayerSpec,
} from "./sceneTypes";

export function createShapeFromSpheresLayer(spec: ResearchSpheresLayerSpec) {
  const count = spec.centers.length / 3;
  const groups = new Float32Array(count);
  for (let i = 0; i < count; i++) groups[i] = i;
  const spheres = Spheres.create(spec.centers, groups, count);
  return Shape.create(
    spec.label,
    spec,
    spheres,
    () => spec.color,
    () => spec.radius,
    () => spec.label,
  );
}

export function createShapeFromCylindersLayer(spec: ResearchCylindersLayerSpec) {
  const count = spec.starts.length / 3;
  const builder = CylindersBuilder.create(count, count);
  for (let i = 0; i < count; i++) {
    builder.add(spec.starts[i * 3], spec.starts[i * 3 + 1], spec.starts[i * 3 + 2],
                spec.ends[i * 3], spec.ends[i * 3 + 1], spec.ends[i * 3 + 2],
                1, true, true, 2, i);
  }
  return Shape.create(
    spec.label,
    spec,
    builder.getCylinders(),
    () => spec.color,
    () => spec.radius,
    () => spec.label,
  );
}

function toMolstarVec3(point: [number, number, number] | number[]) {
  return Vec3.create(point[0], point[1], point[2]);
}

export function createShapeFromLayer(spec: ResearchLayerSpec) {
  const builderState = MeshBuilder.createState(4096, 2048);
  const groupColors: ColorValue[] = [];
  const groupLabels: string[] = [];
  // Set when any primitive brought its own normals, which is what decides whether Mol* has to
  // derive them from the triangles below. The isosurfaces know their exact normal from the
  // field gradient, and averaging incident faces would only blur it.
  let suppliedNormals = false;
  // Per-vertex colouring needs one group per vertex, and those ids have to live past the
  // per-primitive ones. They are handed out after subdivision, so each input triangle takes
  // (level + 1)(level + 2) / 2 of them.
  let nextGroup = spec.primitives.length;

  spec.primitives.forEach((primitive, groupIndex) => {
    builderState.currentGroup = groupIndex;
    groupColors[groupIndex] = primitive.color;
    groupLabels[groupIndex] = primitive.label ?? spec.label;

    if (primitive.kind === "sphere") {
      addSphere(builderState, toMolstarVec3(primitive.center), primitive.radius, 2);
      return;
    }

    if (primitive.kind === "cylinder") {
      const cylinderProps = {
        radiusTop: primitive.radiusTop,
        radiusBottom: primitive.radiusBottom,
        radialSegments: primitive.radialSegments ?? 14,
        topCap: primitive.radiusTop > 0,
        bottomCap: primitive.radiusBottom > 0,
      };
      const from = toMolstarVec3(primitive.start);
      const to = toMolstarVec3(primitive.end);
      if (primitive.radiusTop === primitive.radiusBottom) {
        // Uniform cylinder (bond): addCylinder's matchDir keeps adjacent
        // segments' triangles aligned, and a symmetric radius makes the flip
        // it introduces harmless.
        addCylinder(builderState, from, to, 1, cylinderProps);
      } else {
        // Tapered cylinder (arrowhead cone): addCylinder flips start↔end for
        // half of all directions, which reverses the cone into a bowtie head.
        // addSimpleCylinder pins the orientation so radiusTop is always at
        // `end` and radiusBottom at `start`.
        addSimpleCylinder(builderState, from, to, cylinderProps);
      }
      return;
    }

    if (primitive.kind === "dashed-cylinder") {
      addFixedCountDashedCylinder(
        builderState,
        toMolstarVec3(primitive.start),
        toMolstarVec3(primitive.end),
        1,
        primitive.dashCount,
        false,
        {
          radiusTop: primitive.radius,
          radiusBottom: primitive.radius,
          radialSegments: 10,
        },
      );
      return;
    }

    if (primitive.kind === "triangle") {
      MeshBuilder.addTriangle(
        builderState,
        toMolstarVec3(primitive.a),
        toMolstarVec3(primitive.b),
        toMolstarVec3(primitive.c),
      );
      if (primitive.doubleSided) {
        MeshBuilder.addTriangle(
          builderState,
          toMolstarVec3(primitive.a),
          toMolstarVec3(primitive.c),
          toMolstarVec3(primitive.b),
        );
      }
      return;
    }

    // Push the vertex list once and index into it, rather than calling addTriangle per face.
    // addTriangle appends three fresh vertices and writes the face normal to all three, so a
    // triangle never shares a vertex with its neighbours and Mesh.computeNormals below can only
    // hand back that same face normal. Every isosurface in the site was flat-shaded because of
    // it, whatever its triangle count: the 79k-triangle SCF density read as facets. Shared
    // vertices cost nothing and let computeNormals average across the incident faces, which is
    // what the spheres already get from addSphere.
    // Curve the triangles first, when the primitive brought the normals that define the patch.
    // Values are carried across by interpolating the corner values over the same lattice, which
    // is exact at the corners and linear between, matching how the normals are interpolated. The
    // loops below have to visit the lattice in pnSubdivide's order.
    let vertices = primitive.vertices;
    let faces = primitive.faces;
    let normals = primitive.normals;
    let values = primitive.values;
    const level = primitive.subdivide ?? 1;
    if (normals && level > 1) {
      const curved = pnSubdivide(vertices, normals, faces, level);
      if (values) {
        const perTriangle = ((level + 1) * (level + 2)) / 2;
        const spread = new Float32Array(curved.vertices.length / 3);
        let at = 0;
        for (let triangle = 0; triangle < faces.length / 3; triangle++) {
          const corner = [values[faces[triangle * 3]], values[faces[triangle * 3 + 1]],
                          values[faces[triangle * 3 + 2]]];
          for (let row = 0; row <= level; row++) {
            for (let column = 0; column <= level - row; column++) {
              const v = row / level;
              const u = column / level;
              spread[at++] = corner[0] * (1 - u - v) + corner[1] * u + corner[2] * v;
            }
          }
        }
        if (at !== curved.vertices.length / 3) {
          throw new Error(`value lattice ${at} against ${curved.vertices.length / 3} vertices`);
        }
        values = spread;
        void perTriangle;
      }
      vertices = curved.vertices;
      faces = curved.faces;
      normals = curved.normals;
    }
    if (normals) suppliedNormals = true;

    // One group id per vertex, resolved once so the back-face copy below paints the same
    // colours. Without values every vertex shares the primitive's own group, as before.
    const vertexCount = vertices.length / 3;
    const vertexGroups = new Uint32Array(vertexCount);
    for (let index = 0; index < vertexCount; index++) {
      if (!values) {
        vertexGroups[index] = groupIndex;
        continue;
      }
      const group = nextGroup++;
      groupColors[group] = valueColor(values[index] ?? 0, primitive.valueScale);
      groupLabels[group] = primitive.label ?? spec.label;
      vertexGroups[index] = group;
    }

    const base = builderState.vertices.elementCount;
    for (let index = 0; index < vertexCount; index++) {
      const at = index * 3;
      ChunkedArray.add3(builderState.vertices, vertices[at], vertices[at + 1], vertices[at + 2]);
      if (normals) {
        ChunkedArray.add3(builderState.normals, normals[at], normals[at + 1], normals[at + 2]);
      } else {
        ChunkedArray.add3(builderState.normals, 0, 0, 0);
      }
      ChunkedArray.add(builderState.groups, vertexGroups[index]);
    }
    for (let at = 0; at < faces.length; at += 3) {
      ChunkedArray.add3(builderState.indices, base + faces[at], base + faces[at + 1],
                        base + faces[at + 2]);
    }
    if (primitive.doubleSided) {
      // A second copy of the vertices with the winding reversed. Reusing the same vertices for
      // both windings would give each one two opposed face normals to average and cancel it to
      // zero.
      const back = builderState.vertices.elementCount;
      for (let index = 0; index < vertexCount; index++) {
        const at = index * 3;
        ChunkedArray.add3(builderState.vertices, vertices[at], vertices[at + 1], vertices[at + 2]);
        if (normals) {
          ChunkedArray.add3(builderState.normals, -normals[at], -normals[at + 1], -normals[at + 2]);
        } else {
          ChunkedArray.add3(builderState.normals, 0, 0, 0);
        }
        ChunkedArray.add(builderState.groups, vertexGroups[index]);
      }
      for (let at = 0; at < faces.length; at += 3) {
        ChunkedArray.add3(builderState.indices, back + faces[at], back + faces[at + 2],
                          back + faces[at + 1]);
      }
    }
  });

  const mesh = MeshBuilder.getMesh(builderState);
  if (!suppliedNormals) Mesh.computeNormals(mesh);

  return Shape.create(
    spec.label,
    spec,
    mesh,
    (groupId) => groupColors[groupId] ?? WHITE,
    () => 1,
    (groupId) => groupLabels[groupId] ?? spec.label,
  );
}
