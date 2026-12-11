"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { detectStageProfile, PHONE_QUERY } from "./stage-profile";

/**
 * "cinematic" earns the WebGL stage. "static" gets the CSS fallback and never
 * downloads the 3D chunk at all — the decision gates the import, not just the
 * render, so low-powered devices pay nothing for a scene they will not see.
 */
export type StageCapability = "cinematic" | "static";

/**
 * How far the stage has got: the car downloading, its shaders compiling, ready
 * to draw. Real steps, reported by PaintStage, not a guessed percentage. A
 * rebuild after a lost WebGL context goes through them again.
 */
export type StagePhase = "loading" | "compiling" | "ready";

export const MIN_CPU_CORES = 4;
export const MIN_DEVICE_MEMORY_GB = 4;

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
/** The primary pointer is a finger: phones, tablets, some TV browsers. */
const TOUCH_QUERY = "(pointer: coarse)";

/** Everything the decision depends on, read from the browser in one place. */
export interface StageSignals {
  reducedMotion: boolean;
  saveData: boolean;
  /** `undefined` where the browser does not say (Safari, Firefox). */
  deviceMemory: number | undefined;
  cores: number | undefined;
  /** Asked last, and only if nothing else has ruled the stage out. */
  webGl: () => boolean;
}

/**
 * Deliberately conservative: anything that looks underpowered falls back. A
 * missed 3D scene costs polish; a janky one costs the visitor. Screen size and
 * touch are not reasons to fall back — phones and tablets get the stage too,
 * whichever way up they are held.
 */
export function decideCapability(signals: StageSignals): StageCapability {
  // Motion preference outranks every other signal.
  if (signals.reducedMotion) return "static";
  if (signals.saveData) return "static";
  if (signals.deviceMemory !== undefined && signals.deviceMemory < MIN_DEVICE_MEMORY_GB) {
    return "static";
  }
  if (signals.cores !== undefined && signals.cores < MIN_CPU_CORES) return "static";
  return signals.webGl() ? "cinematic" : "static";
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

// Asked once per page load: every probe creates a WebGL context, and browsers
// only allow a handful before they start dropping the oldest.
let webGlSupport: boolean | undefined;

function hasWebGl(): boolean {
  if (webGlSupport === undefined) {
    try {
      const canvas = document.createElement("canvas");
      webGlSupport = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
      webGlSupport = false;
    }
  }
  return webGlSupport;
}

function detectStageCapability(): StageCapability {
  const nav = navigator as NavigatorWithHints;
  return decideCapability({
    reducedMotion: window.matchMedia(REDUCED_MOTION_QUERY).matches,
    saveData: Boolean(nav.connection?.saveData),
    deviceMemory: nav.deviceMemory,
    cores: nav.hardwareConcurrency,
    webGl: hasWebGl,
  });
}

/** Calls back whenever one of the media queries starts or stops matching. */
function watchQueries(...queries: string[]) {
  return (onChange: () => void): (() => void) => {
    const lists = queries.map((query) => window.matchMedia(query));
    for (const list of lists) list.addEventListener("change", onChange);
    return () => {
      for (const list of lists) list.removeEventListener("change", onChange);
    };
  };
}

/** Honours a motion-preference change without a reload. */
const subscribe = watchQueries(REDUCED_MOTION_QUERY);

const onServer = () => null;

/**
 * `null` on the server and while hydrating, so both render the fallback and
 * there is no mismatch. A client-side navigation to the homepage knows the
 * answer on its first render, which matters on phones: the stage changes the
 * page's height there, and the back button restores a scroll position.
 */
export function useStageCapability(): StageCapability | null {
  return useSyncExternalStore<StageCapability | null>(
    subscribe,
    detectStageCapability,
    onServer,
  );
}

/** True when the visitor's main pointer is a finger. Client-only. */
export function isTouchDevice(): boolean {
  return window.matchMedia(TOUCH_QUERY).matches;
}

const subscribeToScrollFeel = watchQueries(TOUCH_QUERY, PHONE_QUERY);
const wantsNativeScroll = () =>
  isTouchDevice() || detectStageProfile() === "phone";

/**
 * Whether the page keeps the browser's own scrolling: with a finger, and in any
 * window on the phone layout. Follows a resized window or a plugged-in mouse.
 */
export function useNativeScroll(): boolean {
  return useSyncExternalStore(subscribeToScrollFeel, wantsNativeScroll, () => true);
}

/** The longest an idle callback may be put off once the page has loaded, ms. */
const IDLE_TIMEOUT = 2000;

/**
 * When to start downloading the stage. Straight away with a mouse; on touch
 * devices only once the page has loaded and the browser is idle, because the
 * car is a couple of megabytes and the copy and the booking button come first.
 * `immediate` skips that wait: the intro curtain is up, and the car is what it
 * is waiting for.
 */
export function useStageLoadTiming(enabled: boolean, immediate = false): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled || ready) return;

    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => setReady(true);
    const whenIdle = () => {
      // Older Safari has no requestIdleCallback.
      if (typeof window.requestIdleCallback === "function") {
        idle = window.requestIdleCallback(start, { timeout: IDLE_TIMEOUT });
      } else {
        timer = setTimeout(start, 300);
      }
    };

    if (immediate || !isTouchDevice()) {
      timer = setTimeout(start, 0);
    } else if (document.readyState === "complete") {
      whenIdle();
    } else {
      window.addEventListener("load", whenIdle, { once: true });
    }

    return () => {
      window.removeEventListener("load", whenIdle);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, [enabled, ready, immediate]);

  return enabled && ready;
}
