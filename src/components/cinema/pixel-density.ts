/**
 * How many pixels the stage draws per CSS pixel, and when a phone should draw
 * fewer. Kept apart from the scene so the rules can be tested without WebGL.
 */

/** The ceiling with a mouse. */
export const MAX_DENSITY = 1.75;

/**
 * Touch devices start at the first and step down only where that helps. Phone
 * screens are mostly 3×, and the car rests in each act, so a soft edge is easy
 * to see.
 */
export const TOUCH_DENSITIES = [2, 1.5, 1] as const;

/** Below this many frames a second, a phone is asked to try fewer pixels. */
export const SLOW_FPS = 40;

/** How much faster a lower density has to run to be worth its softer picture. */
const WORTHWHILE_GAIN = 1.15;

/** How far the frame rate has to fall, once settled, before trying again. */
const WORSE_THAN_SETTLED = 0.75;

export interface DensityState {
  /** An index into TOUCH_DENSITIES. */
  step: number;
  /** The frame rate one step up, while a lower density is being tried. */
  fpsBefore: number | null;
  /** The frame rate when stepping down was found not to help. */
  settledFps: number | null;
}

/**
 * Where a touch device starts: the lowest density that still covers its screen.
 * Starting above that would make the first step down change nothing, and look
 * like proof that stepping down doesn't help.
 */
export function initialDensity(screenDensity: number): DensityState {
  const covering = TOUCH_DENSITIES.filter((density) => density >= screenDensity);
  return {
    step: Math.max(0, covering.length - 1),
    fpsBefore: null,
    settledFps: null,
  };
}

/**
 * What to do when the last few seconds ran slower than SLOW_FPS.
 *
 * A low frame rate has two causes that look the same from here. The picture can
 * be too heavy, and fewer pixels fix that. Or the browser is holding the page
 * back, as an iPhone in Low Power Mode does at 30 fps, and fewer pixels only
 * blur the car. So it tries one step down, and goes back up if that gained
 * nothing.
 */
export function whenSlow(state: DensityState, fps: number): DensityState {
  const { step, fpsBefore, settledFps } = state;

  if (settledFps !== null && fps >= settledFps * WORSE_THAN_SETTLED) return state;

  if (fpsBefore !== null && fps < fpsBefore * WORTHWHILE_GAIN) {
    return { step: step - 1, fpsBefore: null, settledFps: fps };
  }

  if (step === TOUCH_DENSITIES.length - 1) return state;
  return { step: step + 1, fpsBefore: fps, settledFps: null };
}
