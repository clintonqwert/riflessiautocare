import { describe, expect, it } from "vitest";
import { sidewaysView } from "./sideways-view";

const half = (fov: number) => Math.tan((fov * Math.PI) / 360);

describe("sidewaysView", () => {
  it("fits the desktop picture under the header, against the right edge", () => {
    const view = sidewaysView(30, 844, 340);
    // The original view now spans the 275px below the header.
    expect(half(view.fov) / half(30)).toBeCloseTo(340 / 275);
    // Its right edge (half of 275 × 1.6 from its centre) meets the screen's.
    expect(844 / 2 + view.right + (275 * 1.6) / 2).toBeCloseTo(844);
    expect(view.down).toBe(32.5);
  });

  it("also clears the booking bar on phones narrow enough to have it", () => {
    const view = sidewaysView(30, 667, 331);
    expect(half(view.fov) / half(30)).toBeCloseTo(331 / 201);
    expect(view.down).toBe(0);
  });

  it("leaves the camera alone while the canvas has no size", () => {
    expect(sidewaysView(30, 0, 0)).toEqual({ fov: 30, right: 0, down: 0 });
  });
});
