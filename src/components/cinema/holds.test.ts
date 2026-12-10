import { describe, expect, it } from "vitest";
import { applyHolds, MAX_HOLD } from "./holds";

const uniform = [0, 0.25, 0.5, 0.75, 1];
// Shaped like the real page: the services act carries a slot of cards, so its
// section is taller and the stations after it sit further apart.
const uneven = [0, 0.12, 0.24, 0.36, 0.48, 0.72, 0.88];

function sample(stations: number[], hold: number, steps = 400): number[] {
  return Array.from({ length: steps + 1 }, (_, i) =>
    applyHolds(i / steps, stations, hold),
  );
}

describe("applyHolds", () => {
  it("rests exactly on each act's pose while inside its hold", () => {
    const n = uneven.length - 1;
    uneven.forEach((station, i) => {
      expect(applyHolds(station, uneven, 0.4)).toBeCloseTo(i / n, 10);
    });
    // Just either side of a station is still inside the plateau.
    expect(applyHolds(0.24 - 0.01, uneven, 0.4)).toBe(2 / n);
    expect(applyHolds(0.24 + 0.01, uneven, 0.4)).toBe(2 / n);
  });

  it("moves between acts outside the holds", () => {
    const mid = applyHolds(0.6, uneven, 0.4);
    expect(mid).toBeGreaterThan(4 / 6);
    expect(mid).toBeLessThan(5 / 6);
  });

  it("never runs backwards", () => {
    for (const stations of [uniform, uneven]) {
      for (const hold of [0, 0.2, 0.5, 0.9]) {
        const values = sample(stations, hold);
        for (let i = 1; i < values.length; i++) {
          expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
        }
      }
    }
  });

  it("has no jumps at the edges of a hold", () => {
    const values = sample(uneven, 0.4, 4000);
    for (let i = 1; i < values.length; i++) {
      expect(values[i] - values[i - 1]).toBeLessThan(0.01);
    }
  });

  it("maps the ends of the scroll to the first and last act", () => {
    expect(applyHolds(0, uneven, 0.4)).toBe(0);
    expect(applyHolds(1, uneven, 0.4)).toBe(1);
    // The last act's section is taller than the screen, so its station sits
    // before the end of the scroll; everything after it rests on it.
    expect(applyHolds(0.95, uneven, 0.4)).toBe(1);
  });

  it("is the identity with no hold and evenly spaced acts", () => {
    for (const p of [0, 0.1, 0.33, 0.5, 0.8, 1]) {
      expect(applyHolds(p, uniform, 0)).toBeCloseTo(p, 10);
    }
  });

  it("caps the hold at MAX_HOLD, so there is always travel between acts", () => {
    for (const p of [0.05, 0.18, 0.3, 0.42, 0.6, 0.8]) {
      expect(applyHolds(p, uneven, 5)).toBe(applyHolds(p, uneven, MAX_HOLD));
    }
    // Midway between two acts, the camera is still moving.
    const mid = applyHolds(0.18, uneven, MAX_HOLD);
    expect(mid).toBeGreaterThan(1 / 6);
    expect(mid).toBeLessThan(2 / 6);
  });

  it("clamps out-of-range input", () => {
    expect(applyHolds(-0.2, uneven, 0.4)).toBe(0);
    expect(applyHolds(1.3, uneven, 0.4)).toBe(1);
  });

  it("falls back to raw progress until the acts have been measured", () => {
    expect(applyHolds(0.42, [], 0.4)).toBe(0.42);
    expect(applyHolds(0.42, [0.5], 0.4)).toBe(0.42);
  });

  it("survives two acts measured at the same position", () => {
    const values = sample([0, 0.5, 0.5, 1], 0.4);
    expect(values.every(Number.isFinite)).toBe(true);
  });
});
