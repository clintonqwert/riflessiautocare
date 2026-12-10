"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import type { StageCapability } from "./capability";
import { ACT_ATTRIBUTE } from "./useScrollStory";

/**
 * The browser is putting the visitor back where they were (a reload, or back
 * from another site). That position was saved on the finished layout, so it is
 * already right for the layout about to appear, and must not be adjusted.
 */
function isRestoringScroll(): boolean {
  const [entry] = performance.getEntriesByType("navigation");
  const type = (entry as PerformanceNavigationTiming | undefined)?.type;
  return type === "reload" || type === "back_forward";
}

/**
 * How far down the screen the visitor is taken to be reading, as a share of it.
 * Below the very top, so an act with only its last line showing is not the one.
 */
const READING_LINE = 0.25;

/** How far down the screen the thing being read sits, or null at the top. */
function findPlace(container: HTMLElement): (() => number) | null {
  if (window.scrollY <= 0 || isRestoringScroll()) return null;
  const line = window.innerHeight * READING_LINE;
  const reading = Array.from(
    container.querySelectorAll<HTMLElement>(`[${ACT_ATTRIBUTE}]`),
  ).find((act) => act.getBoundingClientRect().bottom > line);
  return reading
    ? () => reading.getBoundingClientRect().top
    : () => container.getBoundingClientRect().bottom;
}

/**
 * Holds the page still when the stage changes the layout under a reader.
 *
 * On a phone the acts grow to leave room for the car as soon as the page
 * hydrates. Someone who has already scrolled, or followed a link to
 * `/#services`, would otherwise see the content jump down. Chrome corrects for
 * this by itself but Safari does not, so this measures and moves only by
 * whatever is left over.
 */
export function useKeepPlace(
  containerRef: RefObject<HTMLElement | null>,
  capability: StageCapability | null,
): void {
  const place = useRef<{ measure: () => number; was: number } | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Still hydrating: this is the server's layout, about to be replaced.
    if (capability === null) {
      const measure = findPlace(container);
      place.current = measure && { measure, was: measure() };
      return;
    }

    const held = place.current;
    place.current = null;
    if (!held) return;
    const moved = held.measure() - held.was;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: "instant" });
  }, [containerRef, capability]);
}
