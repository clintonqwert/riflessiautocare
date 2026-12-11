"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { isTouchDevice, type StageCapability } from "./capability";
import { findPlace, placeTop, type Place } from "./place";
import { ACT_ATTRIBUTE } from "./useScrollStory";

/** How long a scroll has to pause before the reader's place is noted, ms. */
const NOTE_DELAY = 100;
/**
 * How long after a turn the page may still be changing shape, ms. Phones report
 * their new size in several steps, and ScrollTrigger re-measures 200 ms later.
 */
const TURN_SETTLES = 400;

const STORAGE_KEY = "home-place";

/** Remembers the place across a reload or a visit to another site. */
function savePlace(place: Place | null) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(place));
  } catch {
    // Storage can be blocked. The browser's own restoring is close enough.
  }
}

/**
 * The place left behind, if the browser is putting the visitor back there.
 *
 * Browsers disagree about how: Safari goes to the same pixel and Chrome to the
 * same element. With the page about to change height, the first lands somewhere
 * else before the change and the second after it, so neither can be built on.
 */
function takeSavedPlace(): Place | null {
  const [entry] = performance.getEntriesByType("navigation");
  const type = (entry as PerformanceNavigationTiming | undefined)?.type;
  if (type !== "reload" && type !== "back_forward") return null;
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as Place | null) : null;
  } catch {
    return null;
  }
}

/** The acts, then every section after the sequence, in page order. */
function getBlocks(container: HTMLElement): HTMLElement[] {
  const blocks = Array.from(
    container.querySelectorAll<HTMLElement>(`[${ACT_ATTRIBUTE}]`),
  );
  for (let next = container.nextElementSibling; next; next = next.nextElementSibling) {
    if (next instanceof HTMLElement) blocks.push(next);
  }
  return blocks;
}

/** Scrolls without the browser's own scroll anchoring adding a correction. */
function scrollPageTo(top: number) {
  const root = document.documentElement;
  root.style.overflowAnchor = "none";
  window.scrollTo({ top, behavior: "instant" });
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.style.removeProperty("overflow-anchor")),
  );
}

/**
 * Keeps the reader on the section they were reading when the page changes shape
 * around them. Two things do that:
 *
 * - The stage being ruled out. The server leaves room for the car in every act,
 *   so a phone that gets the static page closes those gaps as it hydrates (and
 *   again if reduced motion is switched on mid-visit). A phone that gets the
 *   car has its final layout from the first paint, so nothing moves.
 * - Turning a phone or tablet, which swaps one layout for another.
 *
 * Someone at the very top stays at the very top.
 */
export function useKeepPlace(
  containerRef: RefObject<HTMLElement | null>,
  capability: StageCapability | null,
): void {
  const noted = useRef<{
    place: Place | null;
    scrollY: number;
    /** The sequence's height when noted, to tell whether anything changed. */
    height: number;
  } | null>(null);
  const wasHydrating = useRef(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const hydrated = wasHydrating.current;
    wasHydrating.current = capability === null;
    const before = noted.current;

    if (before && container.offsetHeight !== before.height) {
      restore(container, (hydrated ? takeSavedPlace() : null) ?? before.place);
    }
    noted.current = note(container);
  }, [containerRef, capability]);

  useEffect(() => {
    const onLeave = () => {
      if (containerRef.current) savePlace(note(containerRef.current).place);
    };
    window.addEventListener("pagehide", onLeave);
    return () => window.removeEventListener("pagehide", onLeave);
  }, [containerRef]);

  useEffect(() => {
    const container = containerRef.current;
    // A mouse user resizing a window expects it to behave like any other page.
    if (!container || !isTouchDevice()) return;

    let width = window.innerWidth;
    let noting: ReturnType<typeof setTimeout> | undefined;
    let turning: ReturnType<typeof setTimeout> | undefined;

    const hold = () => restore(container, noted.current?.place ?? null);
    const finishTurn = () => {
      clearTimeout(turning);
      turning = undefined;
    };
    const onScroll = () => {
      // Scrolling during a turn is the browser's doing, or ours.
      if (turning !== undefined) return;
      clearTimeout(noting);
      noting = setTimeout(() => {
        // Still where the last turn left them: the place noted before it is
        // the better one, and turning back returns to exactly there.
        if (noted.current && Math.abs(window.scrollY - noted.current.scrollY) < 2) return;
        noted.current = note(container);
      }, NOTE_DELAY);
    };
    const onResize = () => {
      // A phone's toolbar sliding away changes only the height, on every scroll.
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      clearTimeout(noting);
      clearTimeout(turning);
      hold();
      turning = setTimeout(() => {
        hold();
        if (noted.current) {
          noted.current.scrollY = window.scrollY;
          noted.current.height = container.offsetHeight;
        }
        finishTurn();
      }, TURN_SETTLES);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    // The visitor is moving the page again; leave it to them.
    window.addEventListener("touchstart", finishTurn, { passive: true });
    return () => {
      clearTimeout(noting);
      finishTurn();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("touchstart", finishTurn);
    };
  }, [containerRef]);
}

function note(container: HTMLElement) {
  const { scrollY } = window;
  return {
    place:
      scrollY > 0
        ? findPlace(
            getBlocks(container).map((block) => block.getBoundingClientRect()),
            window.innerHeight,
          )
        : null,
    scrollY,
    height: container.offsetHeight,
  };
}

function restore(container: HTMLElement, place: Place | null) {
  const block = place && getBlocks(container)[place.block];
  if (!block) return;
  const { top, height } = block.getBoundingClientRect();
  const moved = top - placeTop(place, height, window.innerHeight);
  if (Math.abs(moved) >= 1) scrollPageTo(window.scrollY + moved);
}
