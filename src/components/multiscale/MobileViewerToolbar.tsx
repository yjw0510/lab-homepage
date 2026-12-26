"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";

interface Props {
  lang: string;
  isOpen: boolean;
  onToggle: () => void;
  /** The scene's key, on the left of the row. */
  legend: ReactNode;
  /** The camera buttons, shown in a row of their own while the tray is open. */
  children: ReactNode;
}

/** The row under a phone's scene: the scene's key, and the button that opens the camera tray. */
export function MobileViewerToolbar({ lang, isOpen, onToggle, legend, children }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const Icon = isOpen ? X : SlidersHorizontal;

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onToggle();
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [isOpen, onToggle]);

  return (
    <div
      ref={panelRef}
      data-testid="mobile-viewer-toolbar"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !isOpen) return;
        onToggle();
        triggerRef.current?.focus();
      }}
    >
      <div className="flex min-h-16 items-center gap-4 border-t border-border pl-4 pr-2">
        {legend}
        <button
          ref={triggerRef}
          type="button"
          className="ml-auto flex h-12 w-12 shrink-0 items-center justify-center text-foreground transition-colors hover:bg-lv-meso-wash focus-visible:outline-offset-[-4px]!"
          onClick={onToggle}
          aria-label={lang === "ko" ? "뷰어 도구" : "Viewer tools"}
          aria-expanded={isOpen}
        >
          <Icon size={20} strokeWidth={1.75} absoluteStrokeWidth />
        </button>
      </div>
      {/* Deliberately unanimated: on the heaviest scene an entrance animation's frame may never
          arrive, and a control may not depend on one in order to exist. */}
      {isOpen ? (
        <div
          className="grid h-12 auto-cols-fr grid-flow-col border-t border-border bg-surface-raised"
          data-testid="mobile-viewer-toolbar-tray"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
