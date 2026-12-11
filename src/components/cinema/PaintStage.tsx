"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import {
  Euler,
  MathUtils,
  PerspectiveCamera,
  Quaternion,
  Vector3,
  WebGLRenderer,
  type MeshPhysicalMaterial,
  type WebGLRendererParameters,
} from "three";
import { isTouchDevice } from "./capability";
import { CarModel } from "./CarModel";
import { fitFov } from "./fit-fov";
import { lightInput } from "./light-input";
import {
  initialDensity,
  MAX_DENSITY,
  SLOW_FPS,
  TOUCH_DENSITIES,
  whenSlow,
} from "./pixel-density";
import { Plinth } from "./Plinth";
import { createSampledPose, samplePose } from "./pose";
import { stageProgress } from "./scroll-progress";
import { sidewaysView } from "./sideways-view";
import {
  cloneStageConfig,
  COMPOSED_ASPECT,
  getStageProfile,
  isSideways,
  livePoses,
  stageConfig,
  subscribeToStageConfig,
  type StageConfig,
} from "./stage-config";
import { waitForShaders } from "./wait-for-shaders";

/**
 * Values that are not worth exposing in the tuning panel — the clearcoat layer
 * tracks roughness closely enough that a separate pair of dials adds noise
 * rather than control.
 */
const CLEARCOAT_RANGE = [0.35, 1] as const;
const CLEARCOAT_ROUGHNESS_RANGE = [0.34, 0.015] as const;
const ENV_INTENSITY_BARE = 0.9;

/** When PerformanceMonitor calls a phone slow. Nothing here uses the upper bound. */
const frameRateBounds = (): [number, number] => [SLOW_FPS, 60];

type MaterialRef = RefObject<MeshPhysicalMaterial | null>;

function sameValues(a: object, b: object): boolean {
  const other = new Map(Object.entries(b));
  return Object.entries(a).every(([key, value]) => other.get(key) === value);
}

/**
 * An immutable snapshot of the config for render-time use. The live object is
 * mutated in place, which React cannot see — taking a copy on every change
 * gives components real values with real identities to depend on. Only a group
 * whose values changed gets a new identity: swapping the phone and desktop
 * profiles changes the camera, and must not rebuild the car's materials.
 *
 * In production nothing calls `setStageValue`, so this resolves once and never
 * updates again. Per-frame animation still reads the live object directly in
 * `StageDirector`; that is not render, so it needs no snapshot.
 */
function useStageSnapshot(): StageConfig {
  const [snapshot, setSnapshot] = useState(cloneStageConfig);
  useEffect(
    () =>
      subscribeToStageConfig((group) => {
        const next = { ...stageConfig[group] };
        setSnapshot((current) =>
          sameValues(current[group], next) ? current : { ...current, [group]: next },
        );
      }),
    [],
  );
  return snapshot;
}

/**
 * Fits the composed picture to the canvas's shape. Runs every frame, because
 * the tuner and a turned phone both change the answer, but only touches the
 * camera when it has changed.
 */
function frameCamera(
  camera: PerspectiveCamera,
  { width, height }: { width: number; height: number },
) {
  const composed = stageConfig.camera.fov;
  const { fov, right, down } = isSideways()
    ? sidewaysView(composed, width, height)
    : {
        fov: fitFov(composed, width / height, COMPOSED_ASPECT[getStageProfile()]),
        right: 0,
        down: 0,
      };
  const shifted = right !== 0 || down !== 0;
  const view = camera.view?.enabled ? camera.view : null;
  const same =
    camera.fov === fov &&
    (shifted
      ? view?.offsetX === -right &&
        view.offsetY === -down &&
        view.fullWidth === width &&
        view.fullHeight === height
      : view === null);
  if (same) return;

  camera.fov = fov;
  // Both of these update the projection matrix.
  if (shifted) camera.setViewOffset(width, height, -right, -down, width, height);
  else {
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
}

/**
 * The single render-loop owner. Camera, exposure, and material all read from
 * one sample per frame — splitting them across components would resample the
 * same curve three times and invite ordering bugs.
 */
function StageDirector({ materialRef }: { materialRef: MaterialRef }) {
  const sampled = useMemo(() => createSampledPose(), []);
  const lookAt = useMemo(
    () => new Vector3(...livePoses[0].target),
    [],
  );
  // Scratch objects for steering the light — allocated once, then only ever
  // changed through their own methods inside the frame loop.
  const steer = useMemo(
    () => ({
      up: new Vector3(0, 1, 0),
      forward: new Vector3(),
      right: new Vector3(),
      turn: new Quaternion(),
      tilt: new Quaternion(),
      rotation: new Euler(),
    }),
    [],
  );
  // The light's current angle in radians. It chases the pointer rather than
  // jumping to it.
  const angle = useRef({ yaw: 0, pitch: 0 });

  useFrame((state, delta) => {
    samplePose(stageProgress.current, sampled);

    // Frame-rate independent damping: the camera chases the scroll pose rather
    // than snapping to it, which is what keeps fast flicks from feeling jumpy.
    const alpha = 1 - Math.pow(0.0016, Math.min(delta, 0.1));

    state.camera.position.lerp(sampled.position, alpha);
    lookAt.lerp(sampled.target, alpha);
    state.camera.lookAt(lookAt);

    // Exposure is the act-to-act lighting ramp — near darkness on arrival,
    // brightest when the coating goes on.
    state.gl.toneMappingExposure = MathUtils.lerp(
      state.gl.toneMappingExposure,
      sampled.exposure,
      alpha,
    );

    // Read live so the tuning panel's material sliders apply on the next frame
    // without rebuilding anything.
    const { material: cfg } = stageConfig;
    const material = materialRef.current;
    if (material) {
      const f = sampled.finish;
      material.roughness = MathUtils.lerp(cfg.roughnessBare, cfg.roughnessCoated, f);
      material.clearcoat = MathUtils.lerp(...CLEARCOAT_RANGE, f);
      material.clearcoatRoughness = MathUtils.lerp(...CLEARCOAT_ROUGHNESS_RANGE, f);
      material.envMapIntensity = MathUtils.lerp(
        ENV_INTENSITY_BARE,
        cfg.envIntensityCoated,
        f,
      );
    }

    const camera = state.camera;
    if (camera instanceof PerspectiveCamera) frameCamera(camera, state.size);

    // The light follows the pointer. Turning the baked environment moves every
    // reflection on the body at once for the cost of one uniform; moving a
    // Lightformer instead would re-bake the cube map on every frame. Yaw turns
    // about the vertical, which reads as left/right from any side of the car;
    // pitch tilts about the camera's own horizontal, so up stays up whichever
    // angle the act is shot from.
    const { interaction } = stageConfig;
    const follow = 1 - Math.exp(-interaction.lightEase * Math.min(delta, 0.1));
    const a = angle.current;
    a.yaw = MathUtils.lerp(
      a.yaw,
      lightInput.x * MathUtils.degToRad(interaction.lightYaw),
      follow,
    );
    a.pitch = MathUtils.lerp(
      a.pitch,
      lightInput.y * MathUtils.degToRad(interaction.lightPitch),
      follow,
    );
    camera.getWorldDirection(steer.forward);
    steer.right.crossVectors(steer.forward, steer.up).normalize();
    steer.tilt.setFromAxisAngle(steer.right, a.pitch);
    steer.turn.setFromAxisAngle(steer.up, a.yaw).multiply(steer.tilt);
    state.scene.environmentRotation.copy(
      steer.rotation.setFromQuaternion(steer.turn),
    );
  });

  return null;
}

/**
 * A showroom light rig built entirely from emissive planes, baked once into an
 * environment map. No HDR file is fetched — nothing here touches the network.
 * The long strips are the important ones: they are what sweep across the
 * crown and through the scoops as the camera travels, which is the brand's
 * whole motif. Intensities live in RIG.
 */
function ShowroomRig({ light }: { light: StageConfig["light"] }) {
  return (
    // `frames={1}` bakes the environment once, so a light change has to remount
    // the whole rig to take effect — hence keying on the values themselves.
    <Environment
      key={Object.values(light).join("|")}
      resolution={256}
      frames={1}
    >
      {/* Overhead softbox — the key light. */}
      <Lightformer
        form="rect"
        intensity={light.key}
        position={[0, 6, 0]}
        target={[0, 0, 0]}
        scale={[10, 3, 1]}
        color={light.keyColor}
      />
      {/* Long side strips — the travelling highlights. */}
      <Lightformer
        form="rect"
        intensity={light.sweepLeft}
        position={[-6.5, 2.4, 2]}
        target={[0, 0, 0]}
        scale={[14, 1.2, 1]}
        color="#ffffff"
      />
      <Lightformer
        form="rect"
        intensity={light.sweepRight}
        position={[6.5, 2, -1.5]}
        target={[0, 0, 0]}
        scale={[12, 1, 1]}
        color={light.keyColor}
      />
      {/* Bronze rim — the brand accent, separating the form from the backdrop. */}
      <Lightformer
        form="rect"
        intensity={light.bronzeRim}
        position={[2.5, 1.2, -6.5]}
        target={[0, 0, 0]}
        scale={[8, 1.4, 1]}
        color={light.bronzeColor}
      />
      {/* Low fill so the underside reads as form rather than a void. */}
      <Lightformer
        form="rect"
        intensity={light.fill}
        position={[0, -3.5, 2]}
        target={[0, 0, 0]}
        scale={[10, 6, 1]}
        color="#3c3c45"
      />
    </Environment>
  );
}

/**
 * Reports a lost WebGL context. Phones drop them under memory pressure or while
 * the tab is in the background, and the canvas stays blank afterwards: the
 * environment and the contact shadow are baked once, and the bake is gone.
 *
 * An effect rather than `onCreated`, so the listener is gone before the canvas
 * unmounts — tearing down a canvas loses its context on purpose.
 */
function ContextWatch({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas, onLost]);
  return null;
}

/**
 * Compiles the scene's shaders before the first frame is drawn.
 *
 * Left to the first frame, the browser waits for the graphics driver with the
 * page frozen — a third of a second on a mid-range phone, just as someone may
 * be reaching for the booking button. Done this way the driver works in the
 * background. Mounted last, once everything it has to compile is in the scene.
 */
function Warmup({ onDone }: { onDone: () => void }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  useEffect(
    () => waitForShaders(gl, scene, camera, onDone),
    [gl, scene, camera, onDone],
  );
  return null;
}

/**
 * Makes the renderer, or reports that the browser refused one.
 *
 * Left to itself, Canvas creates it inside a promise nobody is watching: a
 * refusal (too many contexts open, a blocked GPU) would skip the error boundary
 * and leave a dead canvas on the page. Remembers what it made, because Canvas
 * may ask again before it has been handed the first.
 */
function createRendererFactory(onRefused: () => void) {
  let renderer: WebGLRenderer | undefined;
  return async (defaults: WebGLRendererParameters): Promise<WebGLRenderer> => {
    try {
      renderer ??= new WebGLRenderer({
        ...defaults,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      return renderer;
    } catch {
      onRefused();
      // Never settles: there is nothing to render, and the stage is on its way
      // out.
      return new Promise<never>(() => {});
    }
  };
}

interface PaintStageProps {
  active: boolean;
  /** The car is in the scene and ready to draw, so the stage is worth showing. */
  onReady: () => void;
  /** The car is in the scene and its shaders are compiling. */
  onCompiling?: () => void;
  onContextLost: () => void;
  /** The browser would not give the stage a WebGL context at all. */
  onRefused: () => void;
}

/**
 * Rendered only when `useStageCapability` returns "cinematic", and only ever
 * through a dynamic import — this module and its three/drei dependencies stay
 * out of the main bundle entirely.
 */
export default function PaintStage({
  active,
  onReady,
  onCompiling,
  onContextLost,
  onRefused,
}: PaintStageProps) {
  const materialRef = useRef<MeshPhysicalMaterial | null>(null);
  const config = useStageSnapshot();
  const [touch] = useState(isTouchDevice);
  const [createRenderer] = useState(() => createRendererFactory(onRefused));
  const [density, setDensity] = useState(() => initialDensity(window.devicePixelRatio));
  const maxDpr = touch ? TOUCH_DENSITIES[density.step] : MAX_DENSITY;

  // Measured from the loaded model rather than assumed, so the plinth stays
  // under the wheels if the car is rescaled or replaced.
  const [groundY, setGroundY] = useState<number | null>(null);
  // Fires as Warmup mounts: the car is in, and only the shaders are left.
  useEffect(() => {
    if (groundY !== null) onCompiling?.();
  }, [groundY, onCompiling]);
  const handleGroundY = useCallback((y: number) => setGroundY(y), []);

  const [warm, setWarm] = useState(false);
  const handleWarm = useCallback(() => {
    setWarm(true);
    onReady();
  }, [onReady]);

  return (
    <>
      {/* The canvas renders with alpha, so this gradient is what the form is
          read against. Kept in CSS rather than in the scene: free to render,
          and one place to tune the separation. It follows the car to the right
          on a sideways phone (sideways-view.ts). */}
      <div
        className="stage-backdrop absolute inset-0 sideways:[--stage-backdrop-x:76%]"
        style={{ "--stage-backdrop-lift": `${config.backdrop.lift}%` } as CSSProperties}
      />
      <Canvas
        // Paused outright when the sequence is off screen — the page continues
        // for several more sections and there is no reason to keep a GPU busy.
        // Nor is anything drawn until the shaders are ready (see Warmup).
        frameloop={active && warm ? "always" : "never"}
        dpr={[1, maxDpr]}
        gl={createRenderer}
        camera={{
          fov: config.camera.fov,
          near: 0.1,
          far: 80,
          position: [...livePoses[0].position],
        }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = livePoses[0].exposure;
        }}
      >
        <ContextWatch onLost={onContextLost} />
        {/* A phone that cannot keep up gets a softer picture, if that speeds it up. */}
        {touch && (
          <PerformanceMonitor
            bounds={frameRateBounds}
            onDecline={({ averages }) => {
              // Read now: the monitor empties the list once this returns.
              const fps = averages.reduce((sum, n) => sum + n, 0) / averages.length;
              setDensity((current) => whenSlow(current, fps));
            }}
          />
        )}
        <ShowroomRig light={config.light} />
        <Suspense fallback={null}>
          <CarModel
            paintRef={materialRef}
            form={config.form}
            material={config.material}
            trim={config.trim}
            onGroundY={handleGroundY}
            clearcoat={CLEARCOAT_RANGE}
            clearcoatRoughness={CLEARCOAT_ROUGHNESS_RANGE}
            envIntensityBare={ENV_INTENSITY_BARE}
          />
          {/* Inside Suspense so it mounts with the car — the plinth needs the
              model's measured ground plane, which does not exist until then. */}
          {groundY !== null && (
            <>
              <Plinth
                stage={config.stage}
                groundY={groundY}
                carLength={config.form.length}
                bronzeColor={config.light.bronzeColor}
              />
              <Warmup onDone={handleWarm} />
            </>
          )}
        </Suspense>
        <StageDirector materialRef={materialRef} />
      </Canvas>
    </>
  );
}
