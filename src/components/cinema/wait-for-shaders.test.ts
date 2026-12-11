import { Camera, MeshBasicMaterial, Scene, type Material } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitForShaders } from "./wait-for-shaders";

/** A renderer whose driver finishes each material only when told to. */
function fakeRenderer(materials: Material[]) {
  const programs = new Map<Material, { done: boolean; isReady(): boolean }>();
  for (const material of materials) {
    programs.set(material, {
      done: false,
      isReady() {
        return this.done;
      },
    });
  }
  return {
    compile: () => new Set(materials),
    properties: { get: (m: Material) => ({ currentProgram: programs.get(m) }) },
    finish: (m: Material) => {
      programs.get(m)!.done = true;
    },
    // What three does on dispose: the material's record, program and all, goes.
    dispose: (m: Material) => programs.delete(m),
  };
}

describe("waitForShaders", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = () => {
    const [a, b] = [new MeshBasicMaterial(), new MeshBasicMaterial()];
    const gl = fakeRenderer([a, b]);
    const onReady = vi.fn();
    const stop = waitForShaders(gl, new Scene(), new Camera(), onReady);
    return { a, b, gl, onReady, stop };
  };

  it("waits for every material, then reports once", () => {
    const { a, b, gl, onReady } = setup();
    gl.finish(a);
    vi.advanceTimersByTime(500);
    expect(onReady).not.toHaveBeenCalled();
    gl.finish(b);
    vi.advanceTimersByTime(5000);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("is not stuck by a material disposed while it waits", () => {
    const { a, b, gl, onReady } = setup();
    gl.dispose(a);
    gl.finish(b);
    vi.advanceTimersByTime(50);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("gives up waiting on a driver that never finishes", () => {
    const { onReady } = setup();
    vi.advanceTimersByTime(5000);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("says nothing after being stopped", () => {
    const { onReady, stop } = setup();
    stop();
    vi.advanceTimersByTime(10000);
    expect(onReady).not.toHaveBeenCalled();
  });

  it("carries on if the scene cannot be compiled ahead of time", () => {
    const onReady = vi.fn();
    const gl = {
      compile: () => {
        throw new Error("no");
      },
      properties: { get: () => undefined },
    };
    waitForShaders(gl, new Scene(), new Camera(), onReady);
    vi.advanceTimersByTime(50);
    expect(onReady).toHaveBeenCalledTimes(1);
  });
});
