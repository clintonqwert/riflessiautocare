import {
  decideCapability,
  MIN_CPU_CORES,
  MIN_DEVICE_MEMORY_GB,
  REDUCED_MOTION_QUERY,
  type StageSignals,
} from "./capability";

/** The intro curtain's element id; the inline script finds it by this. */
export const INTRO_ID = "stage-intro";

/**
 * Development only: `?intro` (or `?intro=auto`) forces the intro on a homepage load whatever the
 * checks say, and `?intro=hold` keeps it up until Skip or Escape, for working on
 * its design. The script records the mode on the curtain for React to read.
 */
export const INTRO_DEV_PARAM = "intro";
export const INTRO_MODE_ATTRIBUTE = "data-intro-mode";
export type IntroMode = "auto" | "hold";

/** Set once the intro has been seen, so it plays once per visit. */
export const INTRO_SEEN_KEY = "riflessi:intro-seen";

/**
 * The longest the intro may cover the page, counted from the moment the visitor
 * landed rather than from hydration, ms. Past this the page is revealed and the
 * car fades in whenever it is ready, as it does without the intro.
 */
export const INTRO_MAX_MS = 4000;

/**
 * The shortest it stays up, from landing, ms. On a fast device the car is ready
 * in well under a second, and a curtain that blinks away before its line can be
 * read is worse than none. 2.5 s covers the eyebrow and the headline at an
 * average reading speed (238 words a minute), plus a first try of the light.
 * The hint, which needs about 3 s more, is repeated by the car once it lifts
 * (LightHint), so nobody has to be held long enough to read it here.
 */
export const INTRO_MIN_MS = 2500;

/**
 * When the CSS fail-safe lifts a curtain whose page never hydrated, ms after
 * landing. A little past INTRO_MAX_MS, so a page that does hydrate always gets
 * there first. Handed to the CSS through a custom property on the curtain, so
 * there is one number, not two.
 */
export const INTRO_FAILSAFE_MS = INTRO_MAX_MS + 500;

/** How long the curtain takes to fade, ms. Also handed to the CSS. */
export const INTRO_FADE_MS = 700;

/**
 * What the curtain does when React first sees it, by how long after landing
 * that is. Hydrating past the fail-safe means CSS has already lifted it: it
 * must not come back. Past the cap, it is on its way out, so it fades without
 * taking the scroll or the focus first.
 */
export function introOnHydration(elapsedMs: number): "up" | "closing" | "gone" {
  if (elapsedMs >= INTRO_FAILSAFE_MS) return "gone";
  if (elapsedMs >= INTRO_MAX_MS) return "closing";
  return "up";
}

/**
 * Whether the stage has done what the curtain was waiting for. The car being
 * ready lifts it once its line has been up long enough to read; a car that will
 * never come (no WebGL, a failed download) lifts it at once, with nothing to
 * read about. Held in development's `?intro=hold`. Skip, Escape and the cap
 * are separate, and the caller latches the answer: once lifted, never back.
 */
export function introShouldLift({
  carReady,
  noCar,
  readable,
  holding,
}: {
  carReady: boolean;
  noCar: boolean;
  readable: boolean;
  holding: boolean;
}): boolean {
  if (holding) return false;
  return noCar || (carReady && readable);
}

/** Everything the intro decision reads, from the browser, before first paint. */
export interface IntroSignals extends Omit<StageSignals, "webGl"> {
  /** The intro has already played in this tab. */
  seen: boolean;
  /** The visitor came for a section (`/#services`), not the top. */
  hash: boolean;
  /** `PerformanceNavigationTiming.type`, when the browser reports it. */
  navigationType: string | undefined;
}

/**
 * Whether a fresh landing gets the intro: the device passes every check the
 * stage itself makes except WebGL (too costly to probe before first paint),
 * and the visitor has arrived at the top of the page for the first time.
 *
 * A reload or the back button is left alone, so the browser and `useKeepPlace`
 * can put the reader back where they were without a curtain in the way.
 */
export function introAllowed(signals: IntroSignals): boolean {
  if (signals.seen || signals.hash) return false;
  if (signals.navigationType === "reload" || signals.navigationType === "back_forward") {
    return false;
  }
  return decideCapability({ ...signals, webGl: () => true }) === "cinematic";
}

/**
 * `introAllowed`, as a script small enough to inline after the curtain's
 * markup. It runs while the HTML is still being parsed, so the curtain is
 * either there on the first paint or never there at all, and the hero never
 * flashes before it. Built from the same thresholds as `decideCapability`;
 * intro.test.ts checks the two agree.
 *
 * The curtain is rendered with the `hidden` attribute, so reader modes and
 * text browsers, which ignore CSS, never show it either. The script removes it.
 *
 * Any failure (storage blocked in a private window, an old browser) leaves the
 * curtain hidden: the page without the intro is the safe answer.
 */
export function buildIntroScript({ dev = false }: { dev?: boolean } = {}): string {
  // Only a development build gets the override; production's script has no
  // trace of it.
  const override = dev
    ? `var q=new URLSearchParams(location.search).get(${JSON.stringify(INTRO_DEV_PARAM)});
if(q!==null){el.setAttribute(${JSON.stringify(INTRO_MODE_ATTRIBUTE)},q==="hold"?"hold":"auto");el.removeAttribute("hidden");el.setAttribute("data-show","");return;}
`
    : "";
  return `(function(){try{
var el=document.getElementById(${JSON.stringify(INTRO_ID)});if(!el)return;
${override}var n=navigator,c=n.connection;
if(matchMedia(${JSON.stringify(REDUCED_MOTION_QUERY)}).matches)return;
if(c&&c.saveData)return;
if(n.deviceMemory!==undefined&&n.deviceMemory<${MIN_DEVICE_MEMORY_GB})return;
if(n.hardwareConcurrency!==undefined&&n.hardwareConcurrency<${MIN_CPU_CORES})return;
if(location.hash)return;
var e=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];
if(e&&(e.type==="reload"||e.type==="back_forward"))return;
if(sessionStorage.getItem(${JSON.stringify(INTRO_SEEN_KEY)}))return;
el.removeAttribute("hidden");el.setAttribute("data-show","");
}catch(_){}})()`;
}
