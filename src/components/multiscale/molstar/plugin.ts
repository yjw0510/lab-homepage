import type { MutableRefObject } from "react";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context.js";
import { DefaultPluginUISpec } from "molstar/lib/mol-plugin-ui/spec.js";
import { PluginBehaviors } from "molstar/lib/mol-plugin/behavior.js";
import { PluginConfig } from "molstar/lib/mol-plugin/config.js";
import { Color } from "molstar/lib/mol-util/color/color.js";
import { BACKGROUND } from "./appearance";
import { bindResearchCameraActions } from "./camera";
import { applyResearchCanvasSettings, researchPixelScale } from "./canvas";
import type { CameraSnapshotLike, ResearchCameraActions } from "./sceneTypes";

export function createResearchPlugin() {
  const spec = DefaultPluginUISpec();
  return new PluginUIContext({
    ...spec,
    // Mol*'s camera-focus behaviour, dropped. It binds a double-click to `camera.focus` on
    // whatever was hit and a plain click on empty space to a camera reset, both of which
    // overwrite the placement these scenes solve for themselves. Its floor is worse than the
    // hijack: `minRadius` is 8, written for structures measured in angstroms, and this scene is
    // in nanometres, so one double-click asks for a 8 nm framing of a 4.8 nm cell. Framing here
    // belongs to the fit and reset controls next to the canvas.
    behaviors: spec.behaviors.filter(
      (behavior) => behavior.transformer.id !== PluginBehaviors.Camera.FocusLoci.id),
    layout: {
      initial: {
        isExpanded: false,
        showControls: false,
      },
    },
    components: {
      controls: { left: "none", right: "none", top: "none", bottom: "none" },
      remoteState: "none",
    },
    canvas3d: {
      camera: {
        helper: { axes: { name: "off", params: {} } },
      },
    },
    config: [
      [PluginConfig.Viewport.ShowExpand, false],
      [PluginConfig.Viewport.ShowControls, false],
      [PluginConfig.Viewport.ShowSelectionMode, false],
      [PluginConfig.Viewport.ShowAnimation, false],
      [PluginConfig.General.ResolutionMode, "native"],
      [PluginConfig.General.PixelScale, researchPixelScale()],
    ],
  });
}

export async function mountResearchPlugin({
  container,
  autoRotate,
  backgroundColor,
  actionsRef,
  defaultSnapshotRef,
  cinematic = false,
}: {
  container: HTMLDivElement;
  autoRotate: boolean;
  backgroundColor?: string;
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
  defaultSnapshotRef: MutableRefObject<CameraSnapshotLike | null>;
  cinematic?: boolean;
}) {
  const plugin = createResearchPlugin();
  await plugin.init();
  const mounted = await plugin.mountAsync(container);
  if (!mounted) {
    plugin.dispose();
    return { plugin: null, error: "WebGL could not be initialized in this browser session." };
  }

  await applyResearchCanvasSettings(
    plugin,
    autoRotate,
    backgroundColor ? Color.fromHexStyle(backgroundColor) : BACKGROUND,
    cinematic,
  );
  bindResearchCameraActions(plugin, actionsRef, defaultSnapshotRef);
  return { plugin, error: null };
}
