"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { buttonClasses } from "@/components/ui/button";
import { RiflessiMark } from "@/components/ui/RiflessiMark";
import { cn } from "@/lib/utils";
import { STAGE_SCRIM } from "./stage-surface";
import {
  buildIntroScript,
  INTRO_ID,
  INTRO_MAX_MS,
  INTRO_MIN_MS,
  INTRO_MODE_ATTRIBUTE,
  INTRO_SEEN_KEY,
  type IntroMode,
} from "./intro";

/** Where the stage has got to. Real steps, not a guessed percentage. */
export type StagePhase = "loading" | "compiling" | "ready";

const STEPS: { phase: StagePhase; label: string }[] = [
  { phase: "loading", label: "Bringing the car in" },
  { phase: "compiling", label: "Warming the paint" },
  { phase: "ready", label: "Ready" },
];

/** How much of the gap to the pointer the flashlight closes each frame. */
const LIGHT_EASE = 0.2;

/** Matches the stage's own fade in CinematicSequence. */
const FADE_MS = 700;

// Built once per module: the same string on the server and in the browser.
const SCRIPT = buildIntroScript({ dev: process.env.NODE_ENV === "development" });

const noSubscription = () => () => {};

/**
 * True in the server's HTML and while hydrating it, false once the browser
 * renders on its own. The script only ever runs from the server's HTML, and
 * React warns about a script it is asked to create in the browser (a
 * client-side visit to the homepage), so it is only rendered when it can run.
 */
function useServerHtml(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => false,
    () => true,
  );
}

interface IntroCurtainProps {
  phase: StagePhase;
  /** Nothing left to wait for: the car is ready, failed, or will never come. */
  settled: boolean;
  /** The curtain is up, so the stage should start loading straight away. */
  onShow: () => void;
  /** Whether the curtain is covering the page right now. */
  onUpChange?: (up: boolean) => void;
}

/**
 * A full-screen intro on a fresh landing, held while the car downloads and its
 * shaders compile, so the page is revealed with the car already on stage.
 *
 * Whether it shows is decided before the first paint by the inline script
 * (intro.ts), never by React. The markup is hidden by default: no-JS visitors,
 * crawlers and devices that will not get the car never see it. It lifts when
 * the stage settles (but not before INTRO_MIN_MS), at INTRO_MAX_MS after landing, or on Skip or Escape. If
 * the page's JavaScript never runs, CSS lifts it at 4.5 s (globals.css).
 */
export function IntroCurtain({ phase, settled, onShow, onUpChange }: IntroCurtainProps) {
  const ref = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  // Null until hydration has read what the script decided.
  const [mode, setMode] = useState<IntroMode | null>(null);
  const showing = mode !== null;
  // Development's `?intro=hold`: up until Skip or Escape, for design work.
  const holding = mode === "hold";
  const [closing, setClosing] = useState(false);
  const [gone, setGone] = useState(false);
  const [readable, setReadable] = useState(false);
  const serverHtml = useServerHtml();

  // Read once, after hydration: the script has already decided.
  useEffect(() => {
    const el = ref.current;
    if (el?.hasAttribute("data-show")) {
      setMode(el.getAttribute(INTRO_MODE_ATTRIBUTE) === "hold" ? "hold" : "auto");
      onShow();
    } else {
      setGone(true);
    }
    // onShow is stable and this answer never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => setClosing(true), []);
  // Skip, Escape and the cap close it; the stage settling lifts it too, once
  // the line has been up long enough to read.
  const lifted = closing || (showing && !holding && settled && readable);

  const up = showing && !lifted;
  useEffect(() => onUpChange?.(up), [up, onUpChange]);

  // Both limits count from landing, not from hydration.
  useEffect(() => {
    if (!showing || holding) return;
    const since = performance.now();
    const shortest = setTimeout(() => setReadable(true), Math.max(0, INTRO_MIN_MS - since));
    const longest = setTimeout(close, Math.max(0, INTRO_MAX_MS - since));
    return () => {
      clearTimeout(shortest);
      clearTimeout(longest);
    };
  }, [showing, holding, close]);

  // While it is up: the page stays still behind it, focus stays on Skip, and
  // Escape lifts it. The gutter stays, so nothing behind shifts sideways when
  // the scrollbar goes and comes back.
  useEffect(() => {
    if (!showing || lifted) return;
    const root = document.documentElement;
    const previous = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "stable";
    skipRef.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      // Skip is the only control in here; Tab must not wander behind.
      else if (event.key === "Tab") {
        event.preventDefault();
        skipRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = previous.overflow;
      root.style.scrollbarGutter = previous.gutter;
    };
  }, [showing, lifted, close]);

  // A flashlight that follows the pointer or a finger, a first taste of moving
  // the light on the car. It eases after the input rather than sticking to it,
  // and only runs while the curtain is up. Positions go straight to CSS
  // variables: re-rendering React on every pointer move would be waste.
  useEffect(() => {
    const light = lightRef.current;
    if (!showing || lifted || !light) return;

    let target: { x: number; y: number } | null = null;
    let at: { x: number; y: number } | null = null;
    let frame = 0;
    const step = () => {
      frame = 0;
      if (!target) return;
      at = at
        ? { x: at.x + (target.x - at.x) * LIGHT_EASE, y: at.y + (target.y - at.y) * LIGHT_EASE }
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
  }, [showing, lifted]);

  // Once lifted: remember it for this visit, hand focus to the page, and leave
  // the DOM after the fade. The timer covers a transition that never ends.
  useEffect(() => {
    if (!lifted) return;
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Storage blocked: the script cannot read it either, so nothing is lost.
    }
    if (ref.current?.contains(document.activeElement)) {
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }
    const timer = setTimeout(() => setGone(true), FADE_MS + 100);
    return () => clearTimeout(timer);
  }, [lifted]);

  if (gone) return null;

  const current = STEPS.findIndex((step) => step.phase === phase);

  return (
    <>
      <div
        ref={ref}
        id={INTRO_ID}
        // The inline script below swaps `hidden` for data-show before React
        // hydrates. React leaves both alone afterwards: it never re-applies a
        // prop that has not changed.
        hidden
        suppressHydrationWarning
        data-live={showing ? "" : undefined}
        data-closing={lifted ? "" : undefined}
        role="dialog"
        aria-modal="true"
        aria-label="Loading the showroom"
        className="intro-curtain fixed inset-0 z-[70] flex-col overflow-y-auto overscroll-contain bg-surface"
      >
        {/* The stage's own surface, so the reveal changes nothing but the car
            arriving on it. */}
        <div
          aria-hidden
          className="stage-backdrop absolute inset-0 sideways:[--stage-backdrop-x:76%]"
        />
        <div aria-hidden data-car-room="" className={STAGE_SCRIM} />
        <div ref={lightRef} aria-hidden className="intro-light absolute inset-0" />

        <div className="relative mx-auto flex w-full max-w-container flex-1 flex-col px-5 py-8 md:px-8 md:py-12 sideways:py-4">
          <div className="flex items-center gap-2.5">
            <RiflessiMark className="h-[18px] w-auto shrink-0 text-fg" />
            <span className="font-serif text-xl font-medium tracking-tight text-fg">
              Riflessi
              <span className="ml-2 align-middle font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                Auto Care
              </span>
            </span>
          </div>

          <div className="my-auto max-w-2xl py-10 sideways:py-3">
            <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-accent sideways:text-[11px]">
              While the showroom lights come up
            </p>
            <p className="mt-5 font-serif text-display-sm font-medium tracking-tight text-fg text-balance md:text-display sideways:mt-2 sideways:text-[1.75rem] sideways:leading-[1.1]">
              The light is yours to move.
            </p>
            <div aria-hidden className="riflesso-line mt-7 w-24 sideways:mt-2.5" />
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted md:text-xl sideways:mt-2.5 sideways:text-sm sideways:leading-normal">
              <span className="pointer-coarse:hidden">
                Move your cursor across the car and every reflection follows it.
              </span>
              <span className="hidden pointer-coarse:inline">
                Drag a finger across the car and every reflection follows it.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 sideways:gap-y-3">
            <div className="w-full max-w-xs">
              <ol aria-hidden className="flex gap-1.5">
                {STEPS.map((step, i) => (
                  <li
                    key={step.phase}
                    className={cn(
                      "h-0.5 flex-1 rounded-pill transition-colors duration-500",
                      i < current || phase === "ready"
                        ? "bg-accent"
                        : i === current
                          ? "bg-accent/60 motion-safe:animate-pulse"
                          : "bg-line-strong",
                    )}
                  />
                ))}
              </ol>
              <p role="status" className="mt-3 text-sm text-muted">
                {STEPS[current]?.label}
              </p>
            </div>
            <button
              ref={skipRef}
              type="button"
              onClick={close}
              tabIndex={showing ? 0 : -1}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Skip intro
            </button>
          </div>
        </div>
      </div>
      {serverHtml && <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />}
    </>
  );
}
