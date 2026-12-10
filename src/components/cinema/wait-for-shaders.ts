import type { Camera, Material, Object3D, WebGLRenderer } from "three";

/** How often to ask the driver whether it has finished, ms. */
const POLL = 10;
/**
 * The longest to wait, ms. A car that stutters on its first frame is better
 * than one that never appears.
 */
const DEADLINE = 4000;

type Renderer = Pick<WebGLRenderer, "compile"> & {
  properties: { get(material: Material): unknown };
};

/**
 * Starts compiling everything in the scene and calls `onReady` once the driver
 * has finished, exactly once. Returns a function that stops waiting.
 *
 * three's own `compileAsync` does the same, but it cannot be stopped, and it
 * throws from a timer — never settling its promise — if a material is disposed
 * while it waits. Both happen here: a visitor leaves the page, or rotates.
 */
export function waitForShaders(
  gl: Renderer,
  scene: Object3D,
  camera: Camera,
  onReady: () => void,
): () => void {
  const started = performance.now();
  let pending: Material[] = [];
  try {
    pending = [...gl.compile(scene, camera)];
  } catch {
    // If it cannot be done ahead of time, the first frame does it after all.
  }

  const compiling = (material: Material) => {
    const { currentProgram } = (gl.properties.get(material) ?? {}) as {
      currentProgram?: { isReady(): boolean };
    };
    // No program means the material has been disposed: nothing to wait for.
    return currentProgram !== undefined && !currentProgram.isReady();
  };
  const check = () => {
    pending = pending.filter(compiling);
    if (pending.length === 0 || performance.now() - started > DEADLINE) onReady();
    else timer = setTimeout(check, POLL);
  };
  let timer = setTimeout(check, POLL);
  return () => clearTimeout(timer);
}
