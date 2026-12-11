import { NERO } from "@/lib/design-tokens";
import { getCinemaActs } from "@/lib/content/cinema";
import {
  detectStageProfile,
  isSidewaysPhone,
  PHONE_QUERY,
  SIDEWAYS_QUERY,
  type StageProfile,
} from "./stage-profile";

/**
 * Every tunable value for the homepage stage, in one place.
 *
 * These are the shipped defaults. In development the tuning panel
 * (`StageTuner`) mutates a live copy so the scene can be adjusted by hand;
 * "Copy values" there prints a block to paste back over `STAGE_DEFAULTS`.
 * Production always uses the defaults — the panel is compiled out.
 *
 * There are two profiles (`stage-profile.ts`). "desktop" is `STAGE_DEFAULTS`
 * with each act's `pose`; "phone" lays `PHONE_OVERRIDES` over those defaults
 * and uses each act's `phonePose`.
 */

export interface StageConfig {
  form: {
    /**
     * Overall length in scene units. The model is auto-fitted to this from its
     * own bounds, so the asset's native scale never matters and swapping in a
     * different car needs no measurement.
     *
     * Shape is fixed by the model — see docs/maintenance/STAGE-MODEL.md.
     */
    length: number;
  };
  material: {
    /** Base paint colour. Reflections do most of the work, so keep it dark. */
    color: string;
    metalness: number;
    /** Surface at the start of the scroll — bare, freshly corrected paint. */
    roughnessBare: number;
    /** Surface at the end — a cured ceramic coating. */
    roughnessCoated: number;
    /** Reflection strength once coated. The main "gloss" dial. */
    envIntensityCoated: number;
  };
  /**
   * Everything on the car that is not paint. The model ships without textures,
   * so these are what stop it looking unfinished.
   */
  trim: {
    glassColor: string;
    /** 0 is invisible glass — which is what a stripped transmission map gives. */
    glassOpacity: number;
    glassRoughness: number;
    rimColor: string;
    rimMetalness: number;
    rimRoughness: number;
    tyreColor: string;
    /** Emissive strength on head, brake, and signal lamps. */
    lightGlow: number;
  };
  /**
   * The plinth the car stands on, and the spotlight above it. Together they
   * make the car read as an exhibit rather than a floating object.
   */
  stage: {
    /** Plinth radius as a multiple of the car's length. */
    plinthScale: number;
    plinthColor: string;
    plinthMetalness: number;
    /** Low is a mirror; high is matte concrete. */
    plinthRoughness: number;
    /**
     * Bronze inlay at the rim, in scene units. 0 (the default) omits it — a
     * drawn outline makes the floor read as a raised dais. Non-zero is the
     * hard-edged turntable look, if that is ever wanted deliberately.
     */
    ringWidth: number;
    /** Softness of the shadow pooled under the car. */
    shadowBlur: number;
    shadowOpacity: number;
    /**
     * Brightness of the light pool on the platform. Emissive rather than lit —
     * see Plinth.tsx for why a physical light cannot carry this.
     */
    poolIntensity: number;
    /** Downlight above the car. */
    spotIntensity: number;
    spotHeight: number;
    /** Cone half-angle in degrees. Narrow reads as a hard theatre spot. */
    spotAngle: number;
    /** Edge softness, 0–1. */
    spotPenumbra: number;
    spotColor: string;
  };
  light: {
    /** Overhead softbox. */
    key: number;
    /** The long strips whose highlights travel across the form. */
    sweepLeft: number;
    sweepRight: number;
    /** Brand accent rim, separating the form from the backdrop. */
    bronzeRim: number;
    /** Raising this is the fastest way to flatten the whole image. */
    fill: number;
    keyColor: string;
    bronzeColor: string;
  };
  camera: {
    /** Lower is more telephoto and flatter; higher is wider and more dramatic. */
    fov: number;
  };
  backdrop: {
    /** Percent of the centre pool mixed toward white. 100 = no lift. */
    lift: number;
  };
  /**
   * How the visitor plays with the scene. The light follows the pointer by
   * turning the baked environment — every reflection on the paint moves with
   * it — and the camera rests on each act while its copy is on screen.
   */
  interaction: {
    /**
     * How far the light turns at the left/right edge of the screen, degrees.
     * The highlights slide along the bodywork rather than straight across the
     * screen, so the direction is a matter of feel — negative reverses it.
     */
    lightYaw: number;
    /** How far it rises/falls at the top/bottom edge, degrees. Negative reverses. */
    lightPitch: number;
    /** How quickly the light catches up with the pointer. Higher is snappier. */
    lightEase: number;
    /** Share of the scroll between two acts spent resting on each, 0 – `MAX_HOLD` (holds.ts). */
    hold: number;
  };
}

export const STAGE_DEFAULTS: StageConfig = {
  form: {
    length: 6.65,
  },
  material: {
    // The asset's own finish: exposed carbon, sampled across five points of
    // bodywork in SDC's render of the model. Sits on the Nero Lucido obsidian,
    // and the model's own gold accent meshes land close to champagne bronze.
    color: "#232323",
    metalness: 0.23,
    roughnessBare: 0.19,
    roughnessCoated: 0,
    envIntensityCoated: 2.3,
  },
  trim: {
    glassColor: "#0b0f14",
    glassOpacity: 0.62,
    glassRoughness: 0.06,
    rimColor: "#c9ccd2",
    rimMetalness: 0.95,
    rimRoughness: 0.22,
    tyreColor: "#0c0c0e",
    lightGlow: 1.1,
  },
  stage: {
    // The alpha ramp reaches zero at 0.7 of this radius, so the outer third is
    // invisible and the rim never shows. Sized so the lit part comfortably
    // exceeds the car's footprint.
    plinthScale: 4.2,
    plinthColor: "#17171b",
    // Low metalness on purpose: metals have no diffuse response, so a
    // spotlight pool cannot appear on a mirror-metal surface at all. Polished
    // concrete both catches the pool and keeps a sheen from the environment.
    plinthMetalness: 0.18,
    plinthRoughness: 0.38,
    ringWidth: 0,
    shadowBlur: 3.4,
    shadowOpacity: 0.11,
    poolIntensity: 0.42,
    spotIntensity: 1020,
    spotHeight: 16,
    spotAngle: 38,
    spotPenumbra: 0.7,
    spotColor: "#fff3e0",
  },
  light: {
    key: 10.4,
    sweepLeft: 4.2,
    sweepRight: 4.4,
    bronzeRim: 8.2,
    fill: 0.9,
    keyColor: "#f2d5ab",
    bronzeColor: NERO.accent,
  },
  camera: { fov: 30 },
  backdrop: { lift: 82 },
  interaction: {
    lightYaw: 40,
    lightPitch: 10,
    lightEase: 4,
    hold: 0.4,
  },
};

type StageOverrides = { [G in keyof StageConfig]?: Partial<StageConfig[G]> };

/**
 * Only what a phone does differently. Anything absent — the paint, the trim,
 * the lighting — is shared with desktop, so retuning those changes both.
 */
export const PHONE_OVERRIDES: StageOverrides = {
  // A tall, narrow screen at desktop's 30° needs the camera half again as far
  // away, which flattens the car.
  camera: { fov: 42 },
  // A thumb-flick covers a lot of page, so each act rests for longer.
  interaction: { hold: 0.55 },
};

/**
 * The narrowest screen each profile's camera positions are framed for, as
 * width ÷ height. Narrower ones get a wider view instead of a cropped car —
 * see fit-fov.ts. The smallest phones are the main case.
 */
export const COMPOSED_ASPECT: Record<StageProfile, number> = {
  desktop: 1.25,
  // An iPhone in Safari: the toolbars leave about 745 of its 844 points.
  phone: 390 / 745,
};

/** A fresh copy of a profile's shipped values. */
export function stageDefaultsFor(profile: StageProfile): StageConfig {
  const config = clone(STAGE_DEFAULTS);
  if (profile === "phone") {
    for (const group of Object.keys(PHONE_OVERRIDES) as (keyof StageConfig)[]) {
      Object.assign(config[group], PHONE_OVERRIDES[group]);
    }
  }
  return config;
}

export function cloneStageConfig(config: StageConfig = stageConfig): StageConfig {
  return clone(config);
}

function clone(config: StageConfig): StageConfig {
  return {
    form: { ...config.form },
    material: { ...config.material },
    trim: { ...config.trim },
    stage: { ...config.stage },
    light: { ...config.light },
    camera: { ...config.camera },
    backdrop: { ...config.backdrop },
    interaction: { ...config.interaction },
  };
}

// Client-only in practice: this module rides in the lazy 3D chunk.
let activeProfile = detectStageProfile();

export function getStageProfile(): StageProfile {
  return activeProfile;
}

let sideways = typeof window !== "undefined" && isSidewaysPhone();

/** Whether this is a phone on its side, kept up to date for the render loop. */
export function isSideways(): boolean {
  return sideways;
}

/**
 * The values the scene actually reads: the active profile's defaults, unless
 * the dev panel has changed something.
 */
export const stageConfig: StageConfig = stageDefaultsFor(activeProfile);

type Listener = (changed: keyof StageConfig) => void;
const listeners = new Set<Listener>();

export function subscribeToStageConfig(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Applies a change and notifies the scene. Dev-panel only. */
export function setStageValue<G extends keyof StageConfig, K extends keyof StageConfig[G]>(
  group: G,
  key: K,
  value: StageConfig[G][K],
): void {
  stageConfig[group][key] = value;
  for (const listener of listeners) listener(group);
}

/** Replaces every live value and notifies the scene. */
export function applyStageConfig(next: StageConfig): void {
  for (const group of Object.keys(next) as (keyof StageConfig)[]) {
    Object.assign(stageConfig[group], next[group]);
    for (const listener of listeners) listener(group);
  }
}

export function resetStageConfig(): void {
  applyStageConfig(stageDefaultsFor(activeProfile));
}

/* ---------------------------------------------------------------------------
 * Camera choreography
 *
 * The poses are content (`lib/content/cinema.ts`), but they are also the
 * thing most worth adjusting by eye. This is a mutable working copy the dev
 * panel edits; `pose.ts` samples from it. In production nothing writes to it,
 * so it stays identical to the content module.
 * ------------------------------------------------------------------------- */

export interface LivePose {
  id: string;
  position: [number, number, number];
  target: [number, number, number];
  exposure: number;
  finish: number;
}

/** A fresh copy of a profile's shipped camera positions, one per act. */
export function posesFor(profile: StageProfile): LivePose[] {
  return getCinemaActs().map((act) => {
    const pose = profile === "phone" ? act.phonePose : act.pose;
    return {
      id: act.id,
      position: [...pose.position],
      target: [...pose.target],
      exposure: pose.exposure,
      finish: pose.finish,
    };
  });
}

export const livePoses: LivePose[] = posesFor(activeProfile);

/** Dev-panel only. Mutates a pose in place and notifies the scene. */
export function setPoseValue(
  index: number,
  key: "position" | "target",
  axis: 0 | 1 | 2,
  value: number,
): void;
export function setPoseValue(
  index: number,
  key: "exposure" | "finish",
  value: number,
): void;
export function setPoseValue(
  index: number,
  key: "position" | "target" | "exposure" | "finish",
  a: number,
  b?: number,
): void {
  const pose = livePoses[index];
  if (!pose) return;
  if (key === "position" || key === "target") pose[key][a as 0 | 1 | 2] = b ?? 0;
  else pose[key] = a;
  for (const listener of listeners) listener("camera");
}

/** Replaces every live camera position and notifies the scene. */
export function applyPoses(next: readonly LivePose[]): void {
  livePoses.forEach((pose, i) => Object.assign(pose, next[i]));
  for (const listener of listeners) listener("camera");
}

export function resetPoses(): void {
  applyPoses(posesFor(activeProfile));
}

// Crossing the breakpoint (a resized window, a rotated large phone) swaps the
// whole profile. The camera then glides to its new position like any other.
if (typeof window !== "undefined") {
  window.matchMedia(PHONE_QUERY).addEventListener("change", () => {
    activeProfile = detectStageProfile();
    resetStageConfig();
    resetPoses();
  });
  window.matchMedia(SIDEWAYS_QUERY).addEventListener("change", (event) => {
    sideways = event.matches;
  });
}

/** Serialises the live poses as a paste-ready block for `cinema.ts`. */
export function posesAsSource(): string {
  const n = (v: number) => Number(v.toFixed(3));
  return livePoses
    .map(
      (p) =>
        `// ${p.id}\npose: {\n  position: [${p.position.map(n).join(", ")}],\n  target: [${p.target.map(n).join(", ")}],\n  exposure: ${n(p.exposure)},\n  finish: ${n(p.finish)},\n},`,
    )
    .join("\n");
}

/** Serialises the live values as a paste-ready `STAGE_DEFAULTS` block. */
export function stageConfigAsSource(): string {
  const body = (Object.keys(stageConfig) as (keyof StageConfig)[])
    .map((group) => {
      const entries = Object.entries(stageConfig[group])
        .map(([k, v]) => `    ${k}: ${typeof v === "string" ? `"${v}"` : v},`)
        .join("\n");
      return `  ${group}: {\n${entries}\n  },`;
    })
    .join("\n");
  return `export const STAGE_DEFAULTS: StageConfig = {\n${body}\n};`;
}
