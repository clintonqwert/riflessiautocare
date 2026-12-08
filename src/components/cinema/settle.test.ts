import { describe, expect, it } from "vitest";
import { settleTarget } from "./settle";

// Act tops in page pixels, a 900px viewport apart, settling within 225px.
const acts = [65, 965, 1865, 2765];
const reach = 225;

describe("settleTarget", () => {
  it("glides onto an act just ahead in the direction of travel", () => {
    expect(settleTarget(800, 1, acts, reach)).toBe(965);
    expect(settleTarget(2050, -1, acts, reach)).toBe(1865);
  });

  it("never pulls the reader back past where they stopped", () => {
    // Scrolled gently down from the hero and paused to read: stays put.
    expect(settleTarget(165, 1, acts, reach)).toBeNull();
    // Scrolled up a little past an act's top: stays put.
    expect(settleTarget(900, -1, acts, reach)).toBeNull();
  });

  it("stays put when no act is within reach", () => {
    expect(settleTarget(500, 1, acts, reach)).toBeNull();
    expect(settleTarget(3200, 1, acts, reach)).toBeNull();
  });

  it("leaves a reader already on an act where they are", () => {
    expect(settleTarget(965, 1, acts, reach)).toBeNull();
    expect(settleTarget(965.4, -1, acts, reach)).toBeNull();
  });

  it("treats the reach as inclusive", () => {
    expect(settleTarget(965 - reach, 1, acts, reach)).toBe(965);
  });

  it("does nothing without a direction or without acts", () => {
    expect(settleTarget(800, 0, acts, reach)).toBeNull();
    expect(settleTarget(800, 1, [], reach)).toBeNull();
  });
});
