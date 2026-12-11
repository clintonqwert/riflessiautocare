import { describe, expect, it } from "vitest";
import { findPlace, placeTop } from "./place";

/** Blocks stacked down a page that has been scrolled by `scroll`. */
function stack(heights: number[], scroll: number) {
  let top = -scroll;
  return heights.map((height) => {
    const box = { top, height };
    top += height;
    return box;
  });
}

describe("findPlace and placeTop", () => {
  const upright = [745, 900, 1000];
  const sideways = [340, 360, 1400];

  it("keeps a block that fills the screen from its top, at its top", () => {
    const place = findPlace(stack(upright, 745), 745)!;
    expect(place.block).toBe(1);
    expect(placeTop(place, sideways[1], 340)).toBeCloseTo(0);
  });

  it("keeps someone halfway through a block halfway through it", () => {
    const place = findPlace(stack(upright, 745 + 450), 745)!;
    expect(place).toEqual({ block: 1, into: 0.5 });
    expect(placeTop(place, sideways[1], 340)).toBe(-180);
  });

  it("keeps a block that has nearly arrived the same share of the screen away", () => {
    // 100px of the previous block is still showing: not enough to be reading it.
    const place = findPlace(stack(upright, 645), 745)!;
    expect(place.block).toBe(1);
    expect(placeTop(place, sideways[1], 340)).toBeCloseTo((100 / 745) * 340);
  });

  it("comes back to where it started after turning there and back", () => {
    const place = findPlace(stack(upright, 1000), 745)!;
    expect(placeTop(place, upright[1], 745)).toBeCloseTo(745 - 1000);
  });

  it("has no place past the last block", () => {
    expect(findPlace(stack(upright, 2600), 745)).toBeNull();
  });
});
