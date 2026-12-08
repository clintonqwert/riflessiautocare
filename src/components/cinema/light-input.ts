"use client";

import { useEffect } from "react";

/**
 * Where the visitor is pointing, −1 → 1 on each axis: x runs left to right,
 * y bottom to top, and 0, 0 is the centre of the screen.
 *
 * A mutable box for the same reason as `stageProgress`: it changes on every
 * pointer move, and the render loop reads it inside `useFrame`. Routing it
 * through React state would re-render the tree on every mouse move.
 */
export const lightInput = { x: 0, y: 0 };

/**
 * Lets an element keep the pointer to itself — the light holds still while the
 * pointer is over it. The dev tuning panel uses this, so reaching for a slider
 * does not swing the light it is adjusting.
 */
export const LIGHT_IGNORE_ATTRIBUTE = "data-light-ignore";

/**
 * Feeds `lightInput` from the mouse or pen.
 *
 * Listens on the window rather than the canvas: the stage sits behind the copy
 * with `pointer-events: none`, so the canvas itself never sees the pointer.
 * Passive, and it never prevents anything — the page scrolls and clicks exactly
 * as it would without it.
 *
 * Touch is ignored for now: phones and tablets never get the stage
 * (`capability.ts`), so there is nothing for a finger to light yet.
 */
export function usePointerLight(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const target = event.target;
      if (target instanceof Element && target.closest(`[${LIGHT_IGNORE_ATTRIBUTE}]`)) {
        return;
      }
      lightInput.x = (event.clientX / window.innerWidth) * 2 - 1;
      lightInput.y = 1 - (event.clientY / window.innerHeight) * 2;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      // Back to the composed light the next time the stage mounts.
      lightInput.x = 0;
      lightInput.y = 0;
    };
  }, [enabled]);
}
