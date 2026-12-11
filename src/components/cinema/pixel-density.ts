/**
 * How many pixels the stage draws per CSS pixel, and when a phone should draw
 * fewer. Kept apart from the scene so the rules can be tested without WebGL.
 */

/** The ceiling with a mouse. */
export const MAX_DENSITY = 1.75;

/**
 * Touch devices start at the first and step down only while they can't keep
 * up. Phone screens are mostly 3×, and the car rests in each act, so a soft
 * edge is easy to see. Beyond 2 the cost climbs faster than the sharpness.
 */
export const TOUCH_DENSITIES = [2, 1.5, 1] as const;

/** The next density down, or the same one at the bottom. */
export function lowerDensity(current: number): number {
  return (
    TOUCH_DENSITIES.find((density) => density < current) ??
    TOUCH_DENSITIES[TOUCH_DENSITIES.length - 1]
  );
}

/**
 * The frame rates PerformanceMonitor judges a phone by, as [too slow, fast].
 *
 * `best` is the highest rate seen so far. An iPhone in Low Power Mode holds
 * every page to 30 fps however little it has to draw, so a phone that has never
 * gone faster than about that is treated as capped, not struggling: drawing
 * fewer pixels would blur the car and gain no frames.
 */
export function frameRateBounds(best: number): [number, number] {
  return best > 45 ? [40, 60] : [24, 60];
}
