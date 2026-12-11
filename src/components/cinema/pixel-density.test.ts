import { describe, expect, it } from "vitest";
import {
  initialDensity,
  SLOW_FPS,
  TOUCH_DENSITIES,
  whenSlow,
  type DensityState,
} from "./pixel-density";

/** Plays a phone through some checks; returns the density after each one. */
function play(
  fpsAt: (density: number, check: number) => number,
  checks = 12,
): number[] {
  let state: DensityState = initialDensity(3);
  return Array.from({ length: checks }, (_, check) => {
    const fps = fpsAt(TOUCH_DENSITIES[state.step], check);
    if (fps < SLOW_FPS) state = whenSlow(state, fps);
    return TOUCH_DENSITIES[state.step];
  });
}

/** A phone whose frame rate depends only on how many pixels it draws. */
const gpuLimited = (fpsAtOneAndAHalf: number) => (density: number) =>
  Math.min(60, (fpsAtOneAndAHalf * 1.5 ** 2) / density ** 2);

describe("initialDensity", () => {
  it.each([
    [3, 2],
    [2, 2],
    [1.75, 2],
    [1.5, 1.5],
    [1.33, 1.5],
    [1, 1],
  ])("a %d× screen starts at %d", (screen, density) => {
    expect(TOUCH_DENSITIES[initialDensity(screen).step]).toBe(density);
  });
});

describe("whenSlow", () => {
  it("leaves a fast phone at the sharpest density", () => {
    expect(new Set(play(() => 60))).toEqual(new Set([2]));
  });

  it("goes back to sharp when the page is held at 30 fps, and stays there", () => {
    const [first, ...rest] = play((_, check) => 30 + (check % 3));
    expect(first).toBe(1.5);
    expect(new Set(rest)).toEqual(new Set([2]));
  });

  it.each([60, 50, 42])(
    "settles at 1.5 when that runs at %i fps and 2 is too heavy",
    (fps) => {
      expect(new Set(play(gpuLimited(fps)))).toEqual(new Set([1.5]));
    },
  );

  it.each([30, 20])("goes on to 1 when 1.5 still only runs at %i fps", (fps) => {
    expect(play(gpuLimited(fps)).at(-1)).toBe(1);
  });

  it("stays at the bottom when even that is slow", () => {
    expect(play(gpuLimited(8)).at(-1)).toBe(1);
  });

  it("tries again if a settled phone gets much slower", () => {
    // Held at 30 at first, then hot enough that the pixels start to matter.
    const densities = play((density, check) =>
      check < 4 ? 30 : Math.min(30, gpuLimited(30)(density)),
    );
    expect(densities[3]).toBe(2);
    expect(densities.at(-1)).toBe(1.5);
  });
});
