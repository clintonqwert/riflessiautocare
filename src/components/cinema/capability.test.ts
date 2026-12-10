import { describe, expect, it } from "vitest";
import { decideCapability, type StageSignals } from "./capability";

const capable: StageSignals = {
  reducedMotion: false,
  sidewaysPhone: false,
  saveData: false,
  deviceMemory: 8,
  cores: 8,
  webGl: true,
};

describe("decideCapability", () => {
  it("gives a capable device the stage", () => {
    expect(decideCapability(capable)).toBe("cinematic");
  });

  it("does not hold a missing hint against a browser (Safari reports no memory)", () => {
    expect(
      decideCapability({ ...capable, deviceMemory: undefined, cores: undefined }),
    ).toBe("cinematic");
  });

  it.each<[string, Partial<StageSignals>]>([
    ["reduced motion", { reducedMotion: true }],
    ["a phone turned sideways", { sidewaysPhone: true }],
    ["data saver", { saveData: true }],
    ["too little memory", { deviceMemory: 2 }],
    ["too few cores", { cores: 2 }],
    ["no WebGL", { webGl: false }],
  ])("keeps the static page for %s", (_reason, signal) => {
    expect(decideCapability({ ...capable, ...signal })).toBe("static");
  });
});
