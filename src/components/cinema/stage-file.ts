import type { LivePose, StageConfig } from "./stage-config";
import type { StageProfile } from "./stage-profile";

/**
 * The file a tuning session is saved to and resumed from — development only.
 * How its values get into the code is in docs/maintenance/STAGE-TUNING.md.
 */
export interface StageFile {
  version: 1;
  profile: StageProfile;
  config: StageConfig;
  poses: LivePose[];
}

const round = (value: number) => Number(value.toFixed(3));

export function serializeStageFile(
  profile: StageProfile,
  config: StageConfig,
  poses: readonly LivePose[],
): string {
  const file: StageFile = { version: 1, profile, config, poses: [...poses] };
  return `${JSON.stringify(
    file,
    (_key, value: unknown) => (typeof value === "number" ? round(value) : value),
    2,
  )}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVector(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) && value.length === 3 && value.every((n) => Number.isFinite(n))
  );
}

/**
 * Reads a saved session back, over `current`. Values the file does not have
 * keep their current setting, so a file saved before a new dial was added still
 * loads. Throws with a readable reason if the file is not usable.
 */
export function parseStageFile(
  text: string,
  current: Omit<StageFile, "version">,
): Pick<StageFile, "config" | "poses"> {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That file is not JSON.");
  }
  if (!isRecord(file) || file.version !== 1 || !isRecord(file.config) || !Array.isArray(file.poses)) {
    throw new Error("That is not a stage tuner file.");
  }
  if (file.profile !== current.profile) {
    throw new Error(`That file is for ${String(file.profile)}, not ${current.profile}.`);
  }

  const config = structuredClone(current.config);
  for (const [group, values] of Object.entries(config) as [string, Record<string, unknown>][]) {
    const saved = file.config[group];
    if (!isRecord(saved)) continue;
    for (const key of Object.keys(values)) {
      // Same type as the dial it fills; anything else is a hand-editing slip.
      if (typeof saved[key] === typeof values[key]) values[key] = saved[key];
    }
  }

  const savedPoses: unknown[] = file.poses;
  const poses = current.poses.map((pose): LivePose => {
    const saved = savedPoses.find((p) => isRecord(p) && p.id === pose.id);
    if (
      !isRecord(saved) ||
      !isVector(saved.position) ||
      !isVector(saved.target) ||
      typeof saved.exposure !== "number" ||
      typeof saved.finish !== "number"
    ) {
      throw new Error(`The camera position for "${pose.id}" is missing or broken.`);
    }
    return {
      id: pose.id,
      position: [...saved.position],
      target: [...saved.target],
      exposure: saved.exposure,
      finish: saved.finish,
    };
  });

  return { config, poses };
}
