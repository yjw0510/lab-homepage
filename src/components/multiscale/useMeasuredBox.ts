"use client";

import { useEffect, useRef, useState } from "react";

/**
 * An element's own pixel size, kept current.
 *
 * For drawings that write their coordinate system from it, so that one unit is one CSS px and
 * type and strokes keep their declared size (DESIGN.md R11, R12). Sub-pixel and zero readings are
 * dropped rather than written, so a coordinate system is never built from a box that has not been
 * laid out yet.
 */
export function useMeasuredBox<T extends Element>(initial: { width: number; height: number }) {
  const ref = useRef<T>(null);
  const [box, setBox] = useState(initial);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const update = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      setBox({ width: Math.round(rect.width), height: Math.round(rect.height) });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, box] as const;
}
