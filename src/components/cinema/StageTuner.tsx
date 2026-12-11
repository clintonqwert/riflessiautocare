"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_HOLD } from "./holds";
import { LIGHT_IGNORE_ATTRIBUTE } from "./light-input";
import {
  applyPoses,
  applyStageConfig,
  getStageProfile,
  livePoses,
  posesAsSource,
  resetPoses,
  resetStageConfig,
  setPoseValue,
  setStageValue,
  stageConfig,
  stageConfigAsSource,
  type StageConfig,
} from "./stage-config";
import { parseStageFile, serializeStageFile } from "./stage-file";
import { INTRO_DEV_PARAM, type IntroMode } from "./intro";

/**
 * Development-only control panel for the homepage stage.
 *
 * Never reaches production: `CinematicSequence` only imports this module
 * behind a `process.env.NODE_ENV === "development"` check, which the bundler
 * resolves statically and eliminates.
 *
 * Workflow: drag until it looks right, then "Copy values" (paste over
 * `STAGE_DEFAULTS` and the poses) or "Download … JSON" (hand the file over).
 *
 * Phones have their own camera positions, and this panel is most of a phone
 * wide. So "Phone" opens the homepage in a phone-sized frame and points the
 * same sliders at the stage inside it. The frame is an ordinary same-origin
 * copy of the page: narrow, so it picks the phone layout and profile itself.
 */

/** A running stage the sliders can drive: this page's, or the framed phone's. */
const ownStage = {
  config: stageConfig,
  poses: livePoses,
  profile: getStageProfile,
  setStageValue,
  setPoseValue,
  applyStageConfig,
  applyPoses,
  resetStageConfig,
  resetPoses,
  stageConfigAsSource,
  posesAsSource,
};
type Stage = typeof ownStage;

type TunerWindow = Window & { __stage?: Stage };

/** An iPhone in Safari, once its toolbar has slid away. See `COMPOSED_ASPECT`. */
const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 745;

type Group = keyof StageConfig;

interface RangeControl {
  kind: "range";
  group: Group;
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  hint?: string;
}

interface ColorControl {
  kind: "color";
  group: Group;
  key: string;
  label: string;
}

type Control = RangeControl | ColorControl;

const SECTIONS: { title: string; note: string; controls: Control[] }[] = [
  {
    title: "Body",
    note: "Shape comes from the model; only its scale is tunable here.",
    controls: [
      { kind: "range", group: "form", key: "length", label: "Length", min: 3, max: 12, step: 0.05 },
    ],
  },
  {
    title: "Material",
    note: "Applies on the next frame, no rebuild.",
    controls: [
      { kind: "color", group: "material", key: "color", label: "Paint colour" },
      { kind: "range", group: "material", key: "metalness", label: "Metalness", min: 0, max: 1, step: 0.01 },
      { kind: "range", group: "material", key: "roughnessBare", label: "Roughness (bare)", min: 0, max: 1, step: 0.01 },
      { kind: "range", group: "material", key: "roughnessCoated", label: "Roughness (coated)", min: 0, max: 0.4, step: 0.005 },
      {
        kind: "range", group: "material", key: "envIntensityCoated", label: "Gloss", min: 0.2, max: 5, step: 0.05,
        hint: "Reflection strength once coated — the main shine dial",
      },
    ],
  },
  {
    title: "Trim",
    note: "Everything on the car that is not paint.",
    controls: [
      { kind: "color", group: "trim", key: "glassColor", label: "Glass tint" },
      {
        kind: "range", group: "trim", key: "glassOpacity", label: "Glass opacity", min: 0, max: 1, step: 0.01,
        hint: "0 is invisible glass — the bug that lost the windshield",
      },
      { kind: "range", group: "trim", key: "glassRoughness", label: "Glass roughness", min: 0, max: 0.4, step: 0.005 },
      { kind: "color", group: "trim", key: "rimColor", label: "Rim colour" },
      { kind: "range", group: "trim", key: "rimMetalness", label: "Rim metalness", min: 0, max: 1, step: 0.01 },
      { kind: "range", group: "trim", key: "rimRoughness", label: "Rim roughness", min: 0, max: 1, step: 0.01 },
      { kind: "color", group: "trim", key: "tyreColor", label: "Tyre colour" },
      { kind: "range", group: "trim", key: "lightGlow", label: "Lamp glow", min: 0, max: 4, step: 0.05 },
    ],
  },
  {
    title: "Plinth & spotlight",
    note: "The platform and the downlight pooled on it.",
    controls: [
      { kind: "range", group: "stage", key: "plinthScale", label: "Light spread", min: 1, max: 6, step: 0.05,
        hint: "Keep wide so the disc edge stays out of frame" },
      { kind: "color", group: "stage", key: "plinthColor", label: "Platform colour" },
      { kind: "range", group: "stage", key: "plinthMetalness", label: "Platform metalness", min: 0, max: 1, step: 0.01,
        hint: "High kills the light pool — metals have no diffuse response" },
      { kind: "range", group: "stage", key: "plinthRoughness", label: "Platform roughness", min: 0, max: 1, step: 0.01 },
      { kind: "range", group: "stage", key: "ringWidth", label: "Bronze ring width", min: 0, max: 0.4, step: 0.01,
        hint: "0 = none. Any outline makes the floor read as a raised dais" },
      { kind: "range", group: "stage", key: "poolIntensity", label: "Light pool", min: 0, max: 2, step: 0.01,
        hint: "The visible spotlight footprint on the platform" },
      { kind: "color", group: "stage", key: "spotColor", label: "Spot colour" },
      { kind: "range", group: "stage", key: "spotIntensity", label: "Spot intensity", min: 0, max: 1500, step: 10 },
      { kind: "range", group: "stage", key: "spotHeight", label: "Spot height", min: 2, max: 16, step: 0.1 },
      { kind: "range", group: "stage", key: "spotAngle", label: "Spot angle", min: 8, max: 70, step: 1 },
      { kind: "range", group: "stage", key: "spotPenumbra", label: "Spot softness", min: 0, max: 1, step: 0.01 },
      { kind: "range", group: "stage", key: "shadowOpacity", label: "Ground shadow", min: 0, max: 1, step: 0.01 },
      { kind: "range", group: "stage", key: "shadowBlur", label: "Shadow blur", min: 0.2, max: 6, step: 0.1 },
    ],
  },
  {
    title: "Light",
    note: "Re-bakes the environment map on each change.",
    controls: [
      { kind: "range", group: "light", key: "key", label: "Key (overhead)", min: 0, max: 20, step: 0.1 },
      { kind: "range", group: "light", key: "sweepLeft", label: "Sweep left", min: 0, max: 15, step: 0.1 },
      { kind: "range", group: "light", key: "sweepRight", label: "Sweep right", min: 0, max: 15, step: 0.1 },
      { kind: "range", group: "light", key: "bronzeRim", label: "Bronze rim", min: 0, max: 15, step: 0.1 },
      {
        kind: "range", group: "light", key: "fill", label: "Fill", min: 0, max: 4, step: 0.05,
        hint: "Raising this flattens everything — keep it low for contrast",
      },
      { kind: "color", group: "light", key: "keyColor", label: "Key colour" },
      { kind: "color", group: "light", key: "bronzeColor", label: "Rim colour" },
    ],
  },
  {
    title: "Interaction",
    note: "How the visitor plays with the scene. Applies next frame.",
    controls: [
      {
        kind: "range", group: "interaction", key: "lightYaw", label: "Light swing", min: -90, max: 90, step: 1,
        hint: "Degrees the light turns as the cursor crosses the screen. Negative reverses it",
      },
      {
        kind: "range", group: "interaction", key: "lightPitch", label: "Light tilt", min: -30, max: 30, step: 1,
        hint: "Degrees it rises and falls with the cursor. Negative reverses it",
      },
      {
        kind: "range", group: "interaction", key: "lightEase", label: "Light follow", min: 1, max: 12, step: 0.5,
        hint: "Low trails the cursor lazily; high tracks it tightly",
      },
      {
        kind: "range", group: "interaction", key: "hold", label: "Act hold", min: 0, max: MAX_HOLD, step: 0.01,
        hint: "Share of the scroll between two acts spent resting on each. Scroll to see it",
      },
    ],
  },
  {
    title: "Camera & backdrop",
    note: "",
    controls: [
      {
        kind: "range", group: "camera", key: "fov", label: "Field of view", min: 18, max: 70, step: 1,
        hint: "Low = telephoto and flat, high = wide and dramatic",
      },
      {
        kind: "range", group: "backdrop", key: "lift", label: "Backdrop lift", min: 40, max: 100, step: 1,
        hint: "Lower = brighter pool behind the form (more separation)",
      },
    ],
  },
];

/**
 * Per-act camera editor. This is the "scroll" surface: each act's camera
 * position, aim, exposure and finish, with a jump button so the page scrolls to
 * the act you are editing.
 */
function CameraEditor({
  stage,
  page,
  onChange,
  buttonClass,
}: {
  stage: Stage;
  /** The document the stage is in, for jumping to an act. */
  page: Document;
  onChange: () => void;
  buttonClass: string;
}) {
  const [act, setAct] = useState(0);
  const pose = stage.poses[act];

  const jump = () => {
    // The first act is seen from the very top of the page, where the header
    // still sits above it, not with its own top at the top of the screen.
    if (act === 0) page.defaultView?.scrollTo({ top: 0, behavior: "smooth" });
    else page.getElementById(pose.id)?.scrollIntoView({ behavior: "smooth" });
  };

  const axis = (key: "position" | "target", i: 0 | 1 | 2, label: string) => (
    <div key={`${key}${i}`} className="mt-1.5">
      <label
        htmlFor={`tune-${key}-${i}`}
        className="flex items-baseline justify-between gap-2 text-[11px] text-muted"
      >
        <span>{label}</span>
        <span className="font-mono text-[11px] text-fg">{pose[key][i].toFixed(2)}</span>
      </label>
      <input
        id={`tune-${key}-${i}`}
        type="range"
        min={-45}
        max={45}
        step={0.05}
        value={pose[key][i]}
        onChange={(e) => {
          stage.setPoseValue(act, key, i, Number(e.target.value));
          onChange();
        }}
        className="mt-1 w-full accent-[var(--color-accent)]"
      />
    </div>
  );

  const scalar = (key: "exposure" | "finish", label: string, max: number) => (
    <div className="mt-1.5">
      <label
        htmlFor={`tune-${key}`}
        className="flex items-baseline justify-between gap-2 text-[11px] text-muted"
      >
        <span>{label}</span>
        <span className="font-mono text-[11px] text-fg">{pose[key].toFixed(2)}</span>
      </label>
      <input
        id={`tune-${key}`}
        type="range"
        min={0}
        max={max}
        step={0.01}
        value={pose[key]}
        onChange={(e) => {
          stage.setPoseValue(act, key, Number(e.target.value));
          onChange();
        }}
        className="mt-1 w-full accent-[var(--color-accent)]"
      />
    </div>
  );

  return (
    <section className="mb-4">
      <h2 className="font-sans text-xs font-semibold text-fg">Scroll &amp; camera</h2>
      <p className="mt-0.5 mb-2 text-[10px] leading-snug text-muted">
        Pick an act, jump to it, then frame it.
      </p>

      <div className="flex flex-wrap gap-1">
        {stage.poses.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setAct(i)}
            aria-pressed={i === act}
            className={`rounded-sm border px-1.5 py-0.5 text-[10px] transition-colors ${
              i === act
                ? "border-accent bg-accent text-accent-fg"
                : "border-line-strong bg-overlay text-muted hover:border-accent"
            }`}
          >
            {i + 1}
          </button>
        ))}
        <button type="button" onClick={jump} className={`${buttonClass} ml-auto`}>
          Jump
        </button>
      </div>
      <p className="mt-1.5 font-mono text-[10px] text-accent">{pose.id}</p>

      <p className="mt-2 text-[10px] uppercase tracking-wide text-muted">Position</p>
      {axis("position", 0, "X · left / right")}
      {axis("position", 1, "Y · height")}
      {axis("position", 2, "Z · distance")}

      <p className="mt-2 text-[10px] uppercase tracking-wide text-muted">Aim</p>
      {axis("target", 0, "X")}
      {axis("target", 1, "Y")}
      {axis("target", 2, "Z")}

      {scalar("exposure", "Exposure", 2.5)}
      {scalar("finish", "Coating", 1)}
    </section>
  );
}

/**
 * A full page load, not a client-side navigation: the intro's script only ever
 * runs from the server's HTML, so `router.push` would never show it.
 */
function replayIntro(mode: IntroMode) {
  const url = new URL("/", window.location.origin);
  url.searchParams.set(INTRO_DEV_PARAM, mode);
  window.location.assign(url.href);
}

function readValue(stage: Stage, group: Group, key: string): number | string {
  return (stage.config[group] as Record<string, number | string>)[key];
}

/** The homepage at phone size, scaled down only if the window is short. */
function PhonePreview({
  hidden,
  onStage,
}: {
  hidden: boolean;
  onStage: (stage: Stage | null, page: Document | null) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight - 32) / PHONE_HEIGHT));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // The framed page publishes its stage once its own 3D chunk has loaded, and
  // again with a new one if it reloads. Polling covers both.
  useEffect(() => {
    let current: Stage | null = null;
    const timer = setInterval(() => {
      const inner = frame.current?.contentWindow as TunerWindow | null | undefined;
      const next = inner?.__stage ?? null;
      if (next === current) return;
      current = next;
      onStage(next, next && inner ? inner.document : null);
    }, 200);
    return () => clearInterval(timer);
  }, [onStage]);

  return (
    // Hidden rather than removed: unmounting would throw away the session.
    <div
      className={`fixed inset-0 z-[190] place-items-center bg-surface ${hidden ? "hidden" : "grid"}`}
    >
      <iframe
        ref={frame}
        src="/"
        title="Phone preview"
        width={PHONE_WIDTH}
        height={PHONE_HEIGHT}
        style={{ transform: `scale(${scale})` }}
        className="box-content shrink-0 rounded-md border border-line-strong"
      />
    </div>
  );
}

/**
 * Inside the phone frame there is no panel, only the hook the outer page's
 * panel drives.
 */
function FramedStage() {
  useEffect(() => {
    (window as TunerWindow).__stage = ownStage;
    return () => {
      delete (window as TunerWindow).__stage;
    };
  }, []);
  return null;
}

interface StageTunerProps {
  /** The phone preview is covering this page, so its own stage can rest. */
  onPreviewChange: (previewing: boolean) => void;
}

export function StageTuner(props: StageTunerProps) {
  return window.self === window.top ? <TunerPanel {...props} /> : <FramedStage />;
}

function TunerPanel({ onPreviewChange }: StageTunerProps) {
  const [open, setOpen] = useState(true);
  const [, forceRender] = useState(0);
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<"desktop" | "phone">("desktop");
  const [phoneOpened, setPhoneOpened] = useState(false);
  const [phone, setPhone] = useState<{ stage: Stage; page: Document } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const filePicker = useRef<HTMLInputElement>(null);

  const handlePhoneStage = useCallback(
    (stage: Stage | null, page: Document | null) =>
      setPhone(stage && page ? { stage, page } : null),
    [],
  );

  const show = (next: "desktop" | "phone") => {
    setView(next);
    if (next === "phone") setPhoneOpened(true);
    setProblem(null);
    onPreviewChange(next === "phone");
  };

  // `null` while the phone preview is still loading its stage.
  const tuned = view === "phone" ? phone : { stage: ownStage, page: document };

  const redraw = () => forceRender((n) => n + 1);

  const update = (stage: Stage, group: Group, key: string, value: number | string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    stage.setStageValue(group as any, key as any, value as any);
    redraw();
  };

  const copy = async (stage: Stage) => {
    // Both halves: the look lives in stage-config.ts, the choreography in
    // cinema.ts, and a design session almost always touches each.
    await navigator.clipboard.writeText(
      `${stage.stageConfigAsSource()}\n\n/* --- camera poses, for src/lib/content/cinema.ts --- */\n${stage.posesAsSource()}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const download = (stage: Stage) => {
    const text = serializeStageFile(stage.profile(), stage.config, stage.poses);
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `stage-${stage.profile()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const load = async (stage: Stage, file: File) => {
    try {
      const { config, poses } = parseStageFile(await file.text(), {
        profile: stage.profile(),
        config: stage.config,
        poses: stage.poses,
      });
      stage.applyStageConfig(config);
      stage.applyPoses(poses);
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That file could not be read.");
    }
    redraw();
  };

  const reset = (stage: Stage) => {
    stage.resetStageConfig();
    stage.resetPoses();
    redraw();
  };

  const button =
    "rounded-sm border border-line-strong bg-overlay px-2.5 py-1 text-[11px] font-medium text-fg transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  const preview = phoneOpened && (
    <PhonePreview hidden={view !== "phone"} onStage={handlePhoneStage} />
  );

  if (!open) {
    return (
      <>
        {preview}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`fixed bottom-4 right-4 z-[200] ${button}`}
        >
          Stage tuner
        </button>
      </>
    );
  }

  const panel = (
    <aside
      aria-label="Stage tuner (development only)"
      // Lenis hijacks wheel events for the whole page, which otherwise swallows
      // scrolling inside this panel and moves the sequence instead. This is its
      // documented opt-out.
      data-lenis-prevent
      // Reaching for a slider would otherwise swing the light being adjusted.
      {...{ [LIGHT_IGNORE_ATTRIBUTE]: "" }}
      className="fixed bottom-4 right-4 z-[200] max-h-[88vh] w-[300px] overflow-y-auto overscroll-contain rounded-md border border-line-strong bg-surface/95 p-3 text-fg shadow-lg backdrop-blur"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
          Stage tuner · dev
        </p>
        <button type="button" onClick={() => setOpen(false)} className={button}>
          Hide
        </button>
      </div>

      {/* Loads the homepage afresh with the intro forced on (intro.ts), so the
          whole sequence plays: download, shader warm-up and the lift. */}
      <div role="group" aria-label="Intro" className="mb-3 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => replayIntro("auto")}
          className={button}
        >
          Replay intro
        </button>
        <button
          type="button"
          onClick={() => replayIntro("hold")}
          className={button}
        >
          Hold intro
        </button>
      </div>

      <div
        role="group"
        aria-label="Screen to tune"
        className="mb-3 grid grid-cols-2 gap-1"
      >
        {(["desktop", "phone"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => show(option)}
            aria-pressed={view === option}
            className={`rounded-sm border px-2 py-1 text-[11px] capitalize transition-colors ${
              view === option
                ? "border-accent bg-accent text-accent-fg"
                : "border-line-strong bg-overlay text-muted hover:border-accent"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      {!tuned && <p className="text-[11px] text-muted">Loading the phone preview…</p>}
      {tuned && (
        <>
          <CameraEditor
            stage={tuned.stage}
            page={tuned.page}
            onChange={redraw}
            buttonClass={button}
          />

          {/*
        Collapsible, because the full panel is nearly three screens tall and a
        design session lives in one or two groups at a time. <details> rather
        than state: native, keyboard accessible, and it remembers nothing —
        which is right, since the useful default is everything open.
      */}
          {SECTIONS.map((section) => (
            <details key={section.title} open className="group mb-3">
              <summary className="flex cursor-pointer list-none items-center justify-between rounded-sm py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                <h2 className="font-sans text-xs font-semibold text-fg">
                  {section.title}
                </h2>
                <span
                  aria-hidden
                  className="text-[10px] text-muted transition-transform group-open:rotate-90"
                >
                  ▸
                </span>
              </summary>
              {section.note && (
                <p className="mt-0.5 mb-2 text-[10px] leading-snug text-muted">
                  {section.note}
                </p>
              )}

              {section.controls.map((control) => {
                const id = `tune-${control.group}-${control.key}`;
                const value = readValue(tuned.stage, control.group, control.key);

                return (
                  <div key={id} className="mt-2">
                    <label
                      htmlFor={id}
                      className="flex items-baseline justify-between gap-2 text-[11px] text-muted"
                    >
                      <span>{control.label}</span>
                      <span className="font-mono text-[11px] text-fg">
                        {typeof value === "number"
                          ? value.toFixed(3).replace(/\.?0+$/, "")
                          : value}
                      </span>
                    </label>

                    {control.kind === "range" ? (
                      <input
                        id={id}
                        type="range"
                        min={control.min}
                        max={control.max}
                        step={control.step}
                        value={Number(value)}
                        onChange={(e) =>
                          update(
                            tuned.stage,
                            control.group,
                            control.key,
                            Number(e.target.value),
                          )
                        }
                        className="mt-1 w-full accent-[var(--color-accent)]"
                      />
                    ) : (
                      <input
                        id={id}
                        type="color"
                        value={String(value)}
                        onChange={(e) =>
                          update(tuned.stage, control.group, control.key, e.target.value)
                        }
                        className="mt-1 h-7 w-full cursor-pointer rounded-sm border border-line bg-transparent"
                      />
                    )}

                    {"hint" in control && control.hint && (
                      <p className="mt-0.5 text-[10px] leading-snug text-muted/80">
                        {control.hint}
                      </p>
                    )}
                  </div>
                );
              })}
            </details>
          ))}

          <div className="sticky -bottom-3 border-t border-line bg-surface pt-2 pb-3">
            {problem && (
              <p role="alert" className="mb-2 text-[11px] text-fg">
                {problem}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => download(tuned.stage)}
                className={button}
              >
                Download {view} JSON
              </button>
              <button
                type="button"
                onClick={() => filePicker.current?.click()}
                className={button}
              >
                Load JSON
              </button>
              <button type="button" onClick={() => copy(tuned.stage)} className={button}>
                {copied ? "Copied ✓" : "Copy values"}
              </button>
              <button type="button" onClick={() => reset(tuned.stage)} className={button}>
                Reset
              </button>
            </div>
            <input
              ref={filePicker}
              type="file"
              accept="application/json,.json"
              aria-label="Load a saved stage file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                // Cleared so picking the same file again still counts as a change.
                e.target.value = "";
                if (file) void load(tuned.stage, file);
              }}
            />
          </div>
        </>
      )}
    </aside>
  );

  return (
    <>
      {preview}
      {panel}
    </>
  );
}
