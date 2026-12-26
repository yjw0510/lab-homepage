import { PluginStateObject as SO, PluginStateTransform } from "molstar/lib/mol-plugin-state/objects.js";
import { StateTransformer } from "molstar/lib/mol-state/index.js";
import { ParamDefinition as PD } from "molstar/lib/mol-util/param-definition.js";
import { Task } from "molstar/lib/mol-task/index.js";
import { Mesh } from "molstar/lib/mol-geo/geometry/mesh/mesh.js";
import { Spheres } from "molstar/lib/mol-geo/geometry/spheres/spheres.js";
import { Cylinders } from "molstar/lib/mol-geo/geometry/cylinders/cylinders.js";
import { WHITE } from "./appearance";
import {
  createShapeFromCylindersLayer,
  createShapeFromLayer,
  createShapeFromSpheresLayer,
} from "./shapes";
import type {
  ResearchCylindersLayerSpec,
  ResearchLayerSpec,
  ResearchSpheresLayerSpec,
} from "./sceneTypes";

// Mol* warns and replaces the first transform when a name is registered twice, and a hot reload
// evaluates this module again, so the registered providers are kept on globalThis.
const molstarResearchGlobals = globalThis as typeof globalThis & {
  __labHomepageResearchMeshProvider3D__?: unknown;
  __labHomepageResearchSpheresProvider3D__?: unknown;
  __labHomepageResearchCylindersProvider3D__?: unknown;
};

function createResearchMeshProvider() {
  return PluginStateTransform.BuiltIn({
    name: "multiscale-mesh-provider-3d",
    display: "Research Mesh",
    from: SO.Root,
    to: SO.Shape.Provider,
    params: {
      label: PD.Text("Research Layer"),
      spec: PD.Value<ResearchLayerSpec>({ label: "Research Layer", primitives: [] }),
    },
  })({
    canAutoUpdate() {
      return true;
    },
    apply({ params }) {
      return Task.create("Research Mesh Provider", async () => {
        return new SO.Shape.Provider(
          {
            label: params.label,
            data: params.spec,
            params: Mesh.Params,
            getShape: (_, spec) => createShapeFromLayer(spec),
            geometryUtils: Mesh.Utils,
          },
          { label: params.label },
        );
      });
    },
    update({ b, newParams }) {
      b.data.label = newParams.label;
      b.data.data = newParams.spec;
      b.label = newParams.label;
      return Task.create("Research Mesh Provider", async () => StateTransformer.UpdateResult.Updated);
    },
  });
}

function createResearchSpheresProvider() {
  return PluginStateTransform.BuiltIn({
    name: "multiscale-spheres-provider-3d",
    display: "Research Spheres",
    from: SO.Root,
    to: SO.Shape.Provider,
    params: {
      label: PD.Text("Research Layer"),
      spec: PD.Value<ResearchSpheresLayerSpec>({
        label: "Research Layer",
        centers: new Float32Array(0),
        radius: 1,
        color: WHITE,
      }),
    },
  })({
    canAutoUpdate() {
      return true;
    },
    apply({ params }) {
      return Task.create("Research Spheres Provider", async () => {
        return new SO.Shape.Provider(
          {
            label: params.label,
            data: params.spec,
            params: Spheres.Params,
            getShape: (_, spec) => createShapeFromSpheresLayer(spec),
            geometryUtils: Spheres.Utils,
          },
          { label: params.label },
        );
      });
    },
    update({ b, newParams }) {
      b.data.label = newParams.label;
      b.data.data = newParams.spec;
      b.label = newParams.label;
      return Task.create("Research Spheres Provider", async () => StateTransformer.UpdateResult.Updated);
    },
  });
}

function createResearchCylindersProvider() {
  return PluginStateTransform.BuiltIn({
    name: "multiscale-cylinders-provider-3d",
    display: "Research Cylinders",
    from: SO.Root,
    to: SO.Shape.Provider,
    params: {
      label: PD.Text("Research Layer"),
      spec: PD.Value<ResearchCylindersLayerSpec>({
        label: "Research Layer",
        starts: new Float32Array(0),
        ends: new Float32Array(0),
        radius: 1,
        color: WHITE,
      }),
    },
  })({
    canAutoUpdate() {
      return true;
    },
    apply({ params }) {
      return Task.create("Research Cylinders Provider", async () => {
        return new SO.Shape.Provider(
          {
            label: params.label,
            data: params.spec,
            params: Cylinders.Params,
            getShape: (_, spec) => createShapeFromCylindersLayer(spec),
            geometryUtils: Cylinders.Utils,
          },
          { label: params.label },
        );
      });
    },
    update({ b, newParams }) {
      b.data.label = newParams.label;
      b.data.data = newParams.spec;
      b.label = newParams.label;
      return Task.create("Research Cylinders Provider", async () => StateTransformer.UpdateResult.Updated);
    },
  });
}

export const ResearchMeshProvider3D =
  (molstarResearchGlobals.__labHomepageResearchMeshProvider3D__ as ReturnType<typeof createResearchMeshProvider>) ??
  (molstarResearchGlobals.__labHomepageResearchMeshProvider3D__ = createResearchMeshProvider());

export const ResearchCylindersProvider3D =
  (molstarResearchGlobals.__labHomepageResearchCylindersProvider3D__ as ReturnType<typeof createResearchCylindersProvider>) ??
  (molstarResearchGlobals.__labHomepageResearchCylindersProvider3D__ = createResearchCylindersProvider());

export const ResearchSpheresProvider3D =
  (molstarResearchGlobals.__labHomepageResearchSpheresProvider3D__ as ReturnType<typeof createResearchSpheresProvider>) ??
  (molstarResearchGlobals.__labHomepageResearchSpheresProvider3D__ = createResearchSpheresProvider());
