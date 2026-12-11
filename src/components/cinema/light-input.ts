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
 * Feeds `lightInput` from the mouse, a pen, or a finger.
 *
 * Listens on the window rather than the canvas: the stage sits behind the copy
 * with `pointer-events: none`, so the canvas itself never sees the pointer.
 * Passive, and it never prevents anything — the page scrolls and clicks exactly
 * as it would without it.
 *
 * Fingers are read from touch events, not pointer events. The browser cancels
 * a touch pointer the moment it starts scrolling the page, while touch events
 * keep arriving — so the light goes on following a thumb that is scrolling.
 * When the finger lifts, the light stays where it was left.
 */
export function usePointerLight(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const point = (target: EventTarget | null, clientX: number, clientY: number) => {
      if (target instanceof Element && target.closest(`[${LIGHT_IGNORE_ATTRIBUTE}]`)) {
        return;
      }
      lightInput.x = (clientX / window.innerWidth) * 2 - 1;
      lightInput.y = 1 - (clientY / window.innerHeight) * 2;
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      point(event.target, event.clientX, event.clientY);
    };
    const onTouch = (event: TouchEvent) => {
      // Two fingers are a pinch-zoom, not someone steering the light.
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      point(touch.target, touch.clientX, touch.clientY);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      // Back to the composed light the next time the stage mounts.
      lightInput.x = 0;
      lightInput.y = 0;
    };
  }, [enabled]);
}
