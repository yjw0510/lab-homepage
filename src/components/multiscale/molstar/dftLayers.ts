import type { DftOutputMode, DftSceneKey } from "../overlays/dft/DftMechanismContext";
import { ballAndStick, shortestHeavyBond } from "../ballAndStick";
import {
  ATOM_MATERIAL,
  BLUE,
  ELEMENT_COLORS,
  PALE,
  RED,
  type ResearchLayerSpec,
  SLATE,
} from "./shared";
import type { DftStageData, IsosurfaceMesh } from "./dftStageData";
import { trimBondEndpoints } from "./geometry";

/**
 * Sub-triangles per edge when the isosurfaces are rebuilt as curved PN patches.
 *
 * 3 is 9 triangles per input triangle for nothing on the wire. The curve comes from normals the
 * file already carries, so the alternative to this is shipping nine times the mesh.
 */
const SURFACE_SUBDIVISION = 3;

interface DftVisualState {
  showFinalDensity: boolean;
  finalDensityOpacity: number;
  showDensityEvolution: boolean;
  densityEvolutionOpacity: number;
  showHOMO: boolean;
  homoOpacity: number;
  showLUMO: boolean;
  lumoOpacity: number;
  atomOpacity: number;
  bondOpacity: number;
}

function getDftVisuals(sceneKey: DftSceneKey, outputMode: DftOutputMode): DftVisualState {
  const showDensityEvolution = sceneKey === "D4_scf";
  const showHOMO = sceneKey === "D6_outputs" && outputMode === "homo";
  const showLUMO = sceneKey === "D6_outputs" && outputMode === "lumo";
  const showFrontierOrbital = showHOMO || showLUMO;
  const showFinalDensity = sceneKey === "D6_outputs" && outputMode === "density";

  return {
    showFinalDensity,
    finalDensityOpacity: showFinalDensity ? 0.46 : 0,
    showDensityEvolution,
    densityEvolutionOpacity: showDensityEvolution ? 0.7 : 0,
    // Opaque, so the lobes are depth-tested. The canvas's weighted-blended transparency averages
    // the stacked + and - lobes above and below a ring plane without depth order, which turns the
    // LUMO's sign pattern into one lavender with red and blue rims.
    showHOMO,
    homoOpacity: showHOMO ? 1 : 0,
    showLUMO,
    lumoOpacity: showLUMO ? 1 : 0,
    atomOpacity: showFrontierOrbital ? 0.62 : showDensityEvolution || showFinalDensity ? 0.88 : 1,
    bondOpacity: showFrontierOrbital ? 0.52 : showDensityEvolution || showFinalDensity ? 0.7 : 0.9,
  };
}

/** The two signs of one orbital. Red is positive and blue negative, for the HOMO and LUMO alike. */
function buildOrbitalLayers(
  name: string,
  surface: { positive: IsosurfaceMesh; negative: IsosurfaceMesh },
  opacity: number,
): ResearchLayerSpec[] {
  const lobe = (sign: string, mesh: IsosurfaceMesh, color: typeof RED): ResearchLayerSpec => ({
    label: `${name} ${sign}`,
    primitives: [{
      kind: "mesh",
      vertices: mesh.vertices,
      faces: mesh.faces,
      normals: mesh.normals,
      subdivide: SURFACE_SUBDIVISION,
      color,
    }],
    params: {
      alpha: opacity,
      quality: "high",
      material: { metalness: 0.06, roughness: 0.32, bumpiness: 0.02 },
      emissive: 0.14,
      transparentBackfaces: "off",
    },
  });
  return [lobe("Positive", surface.positive, RED), lobe("Negative", surface.negative, BLUE)];
}

export function buildDftLayers(
  data: DftStageData,
  sceneKey: DftSceneKey,
  activeSnapshotIndex: number,
  outputMode: DftOutputMode,
): ResearchLayerSpec[] {
  const visuals = getDftVisuals(sceneKey, outputMode);
  const activeMolecule = data.molecule;
  // Sizes from the rule every scene shares, measured on this molecule's own bonds.
  const geometry = ballAndStick(
    shortestHeavyBond(activeMolecule.atoms.flat(), activeMolecule.bonds as [number, number][], activeMolecule.elements),
    activeMolecule.elements,
  );
  const layers: ResearchLayerSpec[] = [
    {
      label: "DFT Atoms",
      primitives: activeMolecule.atoms.map((atom, index) => ({
        kind: "sphere" as const,
        center: atom as [number, number, number],
        radius: geometry.ball(activeMolecule.elements[index]),
        color: ELEMENT_COLORS[activeMolecule.elements[index]] ?? SLATE,
      })),
      params: {
        alpha: visuals.atomOpacity,
        quality: "high",
        material: ATOM_MATERIAL,
      },
    },
    {
      label: "DFT Bonds",
      primitives: activeMolecule.bonds.map(([i, j]) => {
        const shortened = trimBondEndpoints(
          activeMolecule.atoms[i],
          activeMolecule.atoms[j],
          geometry.trim(activeMolecule.elements[i]),
          geometry.trim(activeMolecule.elements[j]),
        );
        return {
          kind: "cylinder" as const,
          start: shortened.start,
          end: shortened.end,
          radiusTop: geometry.stick,
          radiusBottom: geometry.stick,
          radialSegments: 12,
          color: SLATE,
        };
      }),
      params: {
        alpha: visuals.bondOpacity,
        quality: "high",
        material: ATOM_MATERIAL,
      },
    },
  ];

  if (visuals.showDensityEvolution) {
    const snapshot = data.densityEvolution.snapshots[activeSnapshotIndex] ?? data.densityEvolution.snapshots[0];
    if (snapshot?.mesh.vertices.length) {
      // A pale neutral rather than a per-frame hue. Measured on the first iteration, 35% of the
      // vertices sit inside a quarter of the ramp and so are painted at or near this colour; a
      // dark base sinks a third of the surface into the dark background, and the density then
      // seems to exist only where the departure is large.
      const color = PALE;
      // The surface is the total density and stays that. What is painted on it is how far this
      // iteration sits from the converged density, because the surface alone overlaps the
      // converged one closely enough that the frames read as the same picture. The mapping was
      // settled once at load; see `frameScales`.
      const valueScale = snapshot.valueScale;
      layers.push({
        label: "SCF Total Density",
        primitives: [{
          kind: "mesh" as const,
          vertices: snapshot.mesh.vertices,
          faces: snapshot.mesh.faces,
          normals: snapshot.mesh.normals,
          subdivide: SURFACE_SUBDIVISION,
          color,
          values: snapshot.mesh.values,
          valueScale,
        }],
        params: {
          alpha: visuals.densityEvolutionOpacity,
          quality: "high",
          material: { metalness: 0.02, roughness: 0.36, bumpiness: 0.02 },
          emissive: 0.08,
          transparentBackfaces: "off",
        },
      });
    }
  }

  if (visuals.showHOMO) {
    if (!data.frontier) return layers;
    layers.push(...buildOrbitalLayers("HOMO", data.frontier.homoIsosurface, visuals.homoOpacity));
  }

  if (visuals.showLUMO) {
    if (!data.frontier) return layers;
    layers.push(...buildOrbitalLayers("LUMO", data.frontier.lumoIsosurface, visuals.lumoOpacity));
  }

  if (visuals.showFinalDensity && data.densityEvolution.finalDensity.mesh.vertices.length) {
    layers.push({
      label: "Converged Electron Density",
      primitives: [
        {
          kind: "mesh" as const,
          vertices: data.densityEvolution.finalDensity.mesh.vertices,
          faces: data.densityEvolution.finalDensity.mesh.faces,
          normals: data.densityEvolution.finalDensity.mesh.normals,
          subdivide: SURFACE_SUBDIVISION,
          // The same colour the SCF surface one page earlier settles on. That surface is painted by
          // departure from the converged density, so at convergence it reads the middle of the ramp;
          // this is that density, and arriving on a different hue would read as a different quantity.
          color: PALE,
        },
      ],
      params: {
        alpha: visuals.finalDensityOpacity,
        quality: "high",
        material: { metalness: 0.03, roughness: 0.42, bumpiness: 0.02 },
        emissive: 0.08,
        transparentBackfaces: "off",
      },
    });
  }

  return layers;
}
