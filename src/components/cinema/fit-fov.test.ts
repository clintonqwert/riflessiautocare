import { describe, expect, it } from "vitest";
import { fitFov } from "./fit-fov";

/** Width of scene visible one unit from the camera. */
const visibleWidth = (fov: number, aspect: number) =>
  2 * Math.tan((fov * Math.PI) / 360) * aspect;

describe("fitFov", () => {
  it("leaves the view alone on the screens it was composed for, and wider", () => {
    expect(fitFov(30, 1.25, 1.25)).toBe(30);
    expect(fitFov(30, 1.6, 1.25)).toBe(30);
  });

  it("keeps the same width of scene in view on a narrower screen", () => {
    const aspect = 820 / 1180;
    const fov = fitFov(30, aspect, 1.25);
    expect(fov).toBeGreaterThan(30);
    expect(visibleWidth(fov, aspect)).toBeCloseTo(visibleWidth(30, 1.25), 6);
  });

  it("ignores a canvas with no size", () => {
    expect(fitFov(30, NaN, 1.25)).toBe(30);
    expect(fitFov(30, 0, 1.25)).toBe(30);
  });
});
