"use client";

import { useEffect, type RefObject } from "react";

/** How much of the gap to the pointer the light closes each frame. */
const EASE = 0.2;

/**
 * A light that follows the pointer or a finger across an element, a first
 * taste of moving the light on the car. It eases after the input rather than
 * sticking to it, and only runs while `active`. Positions go straight to the
 * element's `--intro-light-x/y` custom properties (see `intro-light` in
 * globals.css): re-rendering React on every pointer move would be waste.
 *
 * Reads input the same way as `usePointerLight`: a mouse or pen from pointer
 * events, a finger from touch events, two fingers ignored.
 */
export function useFlashlight(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const light = ref.current;
    if (!active || !light) return;

    let target: { x: number; y: number } | null = null;
    let at: { x: number; y: number } | null = null;
    let frame = 0;
    const step = () => {
      frame = 0;
      if (!target) return;
      at = at
        ? { x: at.x + (target.x - at.x) * EASE, y: at.y + (target.y - at.y) * EASE }
        : { ...target };
      light.style.setProperty("--intro-light-x", `${at.x}px`);
      light.style.setProperty("--intro-light-y", `${at.y}px`);
      if (Math.abs(target.x - at.x) + Math.abs(target.y - at.y) > 0.5) {
        frame = requestAnimationFrame(step);
      }
    };
    const aim = (x: number, y: number) => {
      target = { x, y };
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "touch") aim(event.clientX, event.clientY);
    };
    const onTouch = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (event.touches.length === 1 && touch) aim(touch.clientX, touch.clientY);
    };

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      cancelAnimationFrame(frame);
    };
  }, [ref, active]);
}
