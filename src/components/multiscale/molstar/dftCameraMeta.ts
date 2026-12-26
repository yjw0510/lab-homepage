import type { DftStageData, IsosurfaceMesh } from "./dftStageData";

/** Every mesh vertex as an xyz triple, thinned when there are more than the camera solve needs. */
function sampleMeshVertices(mesh: IsosurfaceMesh, stride = 96) {
  const count = mesh.vertices.length / 3;
  const step = count <= 2000 ? 1 : stride;
  const sampled: number[][] = [];
  for (let index = 0; index < count; index += step) {
    sampled.push([mesh.vertices[index * 3], mesh.vertices[index * 3 + 1],
                  mesh.vertices[index * 3 + 2]]);
  }
  return sampled;
}

export function buildDftCameraMeta(
  data: DftStageData,
  activeSnapshotIndex: number,
) {
  const moleculeAtoms = data.molecule.atoms;
  const points = [...moleculeAtoms];
  const subsets: Record<string, { indices: number[] }> = {
    molecule: { indices: Array.from({ length: moleculeAtoms.length }, (_, index) => index) },
  };
  const anchors: Record<string, [number, number, number]> = {
    molecule_center: [0, 0, 0],
  };

  const addSubset = (id: string, meshes: IsosurfaceMesh[]) => {
    const indices: number[] = [];
    const subsetPoints: number[][] = [];
    meshes.forEach((mesh) => {
      sampleMeshVertices(mesh).forEach((vertex) => {
        indices.push(points.length);
        points.push(vertex);
        subsetPoints.push(vertex);
      });
    });
    subsets[id] = { indices: indices.length > 0 ? indices : subsets.molecule.indices };
    if (subsetPoints.length > 0) {
      const center: [number, number, number] = [0, 0, 0];
      subsetPoints.forEach(([x, y, z]) => {
        center[0] += x;
        center[1] += y;
        center[2] += z;
      });
      anchors[`${id}_center`] = [
        center[0] / subsetPoints.length,
        center[1] / subsetPoints.length,
        center[2] / subsetPoints.length,
      ];
    } else {
      anchors[`${id}_center`] = [0, 0, 0];
    }
  };

  const snapshot = data.densityEvolution.snapshots[activeSnapshotIndex] ?? data.densityEvolution.snapshots[0];
  addSubset("scf_total_density", snapshot ? [snapshot.mesh] : []);
  if (data.frontier) {
    addSubset("homo", [data.frontier.homoIsosurface.positive, data.frontier.homoIsosurface.negative]);
    addSubset("lumo", [data.frontier.lumoIsosurface.positive, data.frontier.lumoIsosurface.negative]);
  }
  addSubset("final_density", [data.densityEvolution.finalDensity.mesh]);

  return {
    points,
    subsets,
    anchors,
  };
}
