import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { cameraActionsFor, canZoom, type CameraAction } from "./cameraZoom";
import { localized } from "./pinnedStep";
import type { LevelId } from "./scrollState";

const ACTIONS = {
  zoomOut: { icon: ZoomOut, en: "Zoom out", ko: "축소" },
  zoomIn: { icon: ZoomIn, en: "Zoom in", ko: "확대" },
  fit: { icon: Maximize2, en: "Fit to Screen", ko: "화면에 맞추기" },
  reset: { icon: RotateCcw, en: "Reset view", ko: "시점 재설정" },
} as const;

/** The camera's buttons with the magnification read between the two that change it. Cells of one
 *  width, 48px each beside the scene's title on desktop and a full row on a phone. */
export function CameraControls({
  level,
  lang,
  magnification,
  onAction,
}: {
  level: LevelId;
  lang: string;
  magnification: number;
  onAction: (action: CameraAction) => void;
}) {
  const cells = cameraActionsFor(level).map((action) => {
    const { icon: Icon, ...label } = ACTIONS[action];
    const title = localized(label, lang);
    const spent = (action === "zoomIn" || action === "zoomOut") && !canZoom(level, magnification, action);
    return (
      <button
        key={action}
        type="button"
        title={title}
        aria-label={title}
        disabled={spent}
        onClick={() => onAction(action)}
        className="relative flex items-center justify-center text-foreground transition-colors enabled:hover:bg-lv-meso-wash
                   disabled:cursor-default disabled:text-border-strong focus-visible:outline-offset-[-4px]!"
      >
        {/* The zoom pair and its reading are one group. */}
        {action === "fit" || action === "reset" ? (
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-border" />
        ) : null}
        <Icon size={20} strokeWidth={1.75} absoluteStrokeWidth />
      </button>
    );
  });
  cells.splice(1, 0, (
    <output
      key="magnification"
      aria-label={lang === "ko" ? "배율" : "Magnification"}
      className="type-mono-meta flex items-center justify-center text-xs text-foreground"
    >
      {Math.round(magnification * 100)}%
    </output>
  ));
  return cells;
}
