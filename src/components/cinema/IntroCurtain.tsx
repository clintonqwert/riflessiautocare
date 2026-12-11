"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { buttonClasses } from "@/components/ui/button";
import { RiflessiMark } from "@/components/ui/RiflessiMark";
import { cn } from "@/lib/utils";
import type { StagePhase } from "./capability";
import {
  buildIntroScript,
  INTRO_FADE_MS,
  INTRO_FAILSAFE_MS,
  INTRO_ID,
  INTRO_MAX_MS,
  INTRO_MIN_MS,
  INTRO_MODE_ATTRIBUTE,
  INTRO_SEEN_KEY,
  introOnHydration,
  introShouldLift,
  type IntroMode,
} from "./intro";
import { STAGE_SCRIM } from "./stage-surface";
import { useFlashlight } from "./useFlashlight";
import { useModalLock } from "./useModalLock";

const STEPS: { phase: StagePhase; label: string }[] = [
  { phase: "loading", label: "Bringing the car in" },
  { phase: "compiling", label: "Setting the light" },
  { phase: "ready", label: "Ready" },
];

// Built once per module: the same string on the server and in the browser.
const SCRIPT = buildIntroScript({ dev: process.env.NODE_ENV === "development" });

// The fail-safe and the fade, handed to globals.css so the numbers live in
// intro.ts alone.
const TIMING = {
  "--intro-failsafe": `${INTRO_FAILSAFE_MS}ms`,
  "--intro-fade": `${INTRO_FADE_MS}ms`,
} as CSSProperties;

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

type ScriptDecision = "off" | IntroMode | "closing" | "gone";

/**
 * What the inline script decided, read from the curtain once React is running:
 *
 * - "off": not shown, or a client-side visit (no script ran).
 * - "auto" or "hold": up.
 * - "closing": React arrived after the cap, so it fades straight away.
 * - "gone": React arrived after the CSS fail-safe had already lifted it.
 *
 * Read from the DOM, not React state, and remembered per curtain element, so
 * the answer and its clock reading are taken once. Null on the server and
 * while hydrating, so both render the same markup.
 */
let decided: { element: Element; decision: ScriptDecision } | null = null;

function readScriptDecision(): ScriptDecision {
  const element = document.getElementById(INTRO_ID);
  if (!element) return "off";
  if (decided?.element === element) return decided.decision;
  let decision: ScriptDecision = "off";
  if (element.getAttribute(INTRO_MODE_ATTRIBUTE) === "hold") {
    // Development's hold ignores the clock: a slow dev compile must not turn
    // it into a curtain that has already gone.
    decision = "hold";
  } else if (element.hasAttribute("data-show")) {
    const start = introOnHydration(performance.now());
    decision = start === "up" ? "auto" : start;
  }
  decided = { element, decision };
  return decision;
}

function useScriptDecision(): ScriptDecision | null {
  return useSyncExternalStore(noSubscription, readScriptDecision, () => null);
}

function markSeen() {
  try {
    sessionStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // Storage blocked: the script cannot read it either, so nothing is lost.
  }
}

interface IntroCurtainProps {
  phase: StagePhase;
  /** No car is coming: no WebGL after all, or the stage failed. */
  noCar: boolean;
  /** The curtain is up, so the stage should start loading straight away. */
  onShow: () => void;
  /** Whether the curtain is covering the page right now. */
  onUpChange: (up: boolean) => void;
}

/**
 * A full-screen intro on a fresh landing, held while the car downloads and its
 * shaders compile, so the page is revealed with the car already on stage.
 *
 * Whether it shows is decided before the first paint by the inline script
 * (intro.ts), never by React. The markup is hidden by default: no-JS visitors,
 * crawlers and devices that will not get the car never see it.
 *
 * It lifts when the car is ready and its line has been up INTRO_MIN_MS, at
 * once if no car is coming, at INTRO_MAX_MS after landing, or on Skip or
 * Escape. Once lifted it stays lifted. If the page's JavaScript never runs, CSS
 * lifts it at INTRO_FAILSAFE_MS, and a page that hydrates after that never
 * shows it again.
 */
export function IntroCurtain({ phase, noCar, onShow, onUpChange }: IntroCurtainProps) {
  const ref = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const decision = useScriptDecision();
  const showing = decision === "auto" || decision === "hold" || decision === "closing";
  const holding = decision === "hold";
  const [lifted, setLifted] = useState(false);
  const [gone, setGone] = useState(false);
  const [readable, setReadable] = useState(false);
  const serverHtml = useServerHtml();

  // Shown, however briefly: the stage loads now, and the hint follows it. A
  // curtain the fail-safe already lifted still counts as seen.
  useEffect(() => {
    if (decision === null || decision === "off") return;
    onShow();
    if (decision === "gone") markSeen();
  }, [decision, onShow]);

  const close = useCallback(() => setLifted(true), []);

  // Latched during render: once the stage has done what the curtain waited
  // for, it lifts and stays lifted, even if the stage goes back a step (a
  // rebuild after a lost WebGL context starts compiling again).
  if (
    showing &&
    !lifted &&
    (decision === "closing" ||
      introShouldLift({ carReady: phase === "ready", noCar, readable, holding }))
  ) {
    setLifted(true);
  }

  const up = showing && !lifted;
  useEffect(() => onUpChange(up), [up, onUpChange]);

  // Both limits count from landing, not from hydration.
  useEffect(() => {
    if (!up || holding) return;
    const since = performance.now();
    const shortest = setTimeout(() => setReadable(true), Math.max(0, INTRO_MIN_MS - since));
    const longest = setTimeout(close, Math.max(0, INTRO_MAX_MS - since));
    return () => {
      clearTimeout(shortest);
      clearTimeout(longest);
    };
  }, [up, holding, close]);

  useModalLock(ref, skipRef, up, close);
  useFlashlight(lightRef, up);

  // Once lifted: remember it for this visit, hand focus to the page, and leave
  // the DOM after the fade. The timer covers a transition that never ends.
  useEffect(() => {
    if (!lifted) return;
    markSeen();
    if (ref.current?.contains(document.activeElement)) {
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }
    const timer = setTimeout(() => setGone(true), INTRO_FADE_MS + 100);
    return () => clearTimeout(timer);
  }, [lifted]);

  if (gone || decision === "off" || decision === "gone") return null;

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
        aria-label="Loading the 3D car"
        // Lenis would otherwise scroll the page behind it (see useModalLock).
        data-lenis-prevent
        style={TIMING}
        // Above the skip link (z-100), which would otherwise show over the
        // curtain before hydration makes the page behind it inert.
        className="intro-curtain fixed inset-0 z-[110] flex-col overflow-y-auto overscroll-contain bg-surface"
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
              La Luce
            </p>
            <p className="mt-5 font-serif text-display-sm font-medium tracking-tight text-fg text-balance md:text-display sideways:mt-2 sideways:text-[1.75rem] sideways:leading-[1.1]">
              The light is yours to move.
            </p>
            <div aria-hidden className="riflesso-line mt-7 w-24 sideways:mt-2.5" />
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted md:text-xl sideways:mt-2.5 sideways:text-sm sideways:leading-normal">
              <span className="pointer-coarse:hidden">
                Move your cursor. The light follows, here and across the car&apos;s paint.
              </span>
              <span className="hidden pointer-coarse:inline">
                Drag a finger. The light follows, here and across the car&apos;s paint.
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
