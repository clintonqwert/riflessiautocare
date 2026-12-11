import { describe, expect, it } from "vitest";
import { frameRateBounds, lowerDensity, TOUCH_DENSITIES } from "./pixel-density";

describe("lowerDensity", () => {
  it("steps down one density at a time", () => {
    expect(lowerDensity(2)).toBe(1.5);
    expect(lowerDensity(1.5)).toBe(1);
  });

  it("stays at the bottom", () => {
    expect(lowerDensity(1)).toBe(1);
  });

  it("starts from the sharpest", () => {
    expect(TOUCH_DENSITIES[0]).toBe(Math.max(...TOUCH_DENSITIES));
  });
});

describe("frameRateBounds", () => {
  const tooSlow = (fps: number, best: number) => fps < frameRateBounds(best)[0];

  it("leaves a phone capped at 30 fps alone", () => {
    expect(tooSlow(30, 30)).toBe(false);
    // The monitor counts in 250 ms windows, so a steady 30 reads as 27 to 36.
    expect(tooSlow(27, 36)).toBe(false);
  });

  it("flags a phone that can do 60 but has fallen to 35", () => {
    expect(tooSlow(35, 60)).toBe(true);
  });

  it("flags a phone that has never got near 30", () => {
    expect(tooSlow(18, 20)).toBe(true);
  });
});
