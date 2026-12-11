"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { CinemaAct } from "@/lib/content/cinema";
import { cn } from "@/lib/utils";
import { useStageCapability, useStageLoadTiming, type StagePhase } from "./capability";
import { IntroCurtain } from "./IntroCurtain";
import { LightHint } from "./LightHint";
import { usePointerLight } from "./light-input";
import { ACT_ATTRIBUTE, useScrollStory } from "./useScrollStory";
import { useKeepPlace } from "./useKeepPlace";
import { StageBoundary } from "./StageBoundary";
import { StageFallback } from "./StageFallback";
import { STAGE_SCRIM } from "./stage-surface";

// ssr:false has to live inside a Client Component for the code split to work
// (next/dist/docs/01-app/02-guides/lazy-loading.md). This is the boundary that
// keeps three, drei, gsap, and lenis out of the main bundle.
const PaintStage = dynamic(() => import("./PaintStage"), { ssr: false });

// The import expression sits inside a branch the bundler resolves at build
// time, so the tuner and its module never enter a production bundle.
const StageTuner =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("./StageTuner").then((m) => m.StageTuner), {
        ssr: false,
      })
    : null;

/**
 * How many times the stage may be rebuilt after the browser drops its WebGL
 * context. Past that the device is out of memory, and the fallback is kinder.
 */
const MAX_REBUILDS = 2;

interface CinematicSequenceProps {
  acts: CinemaAct[];
  /**
   * Extra content rendered full-width beneath an act's copy, keyed by act id.
   * Server components can be passed straight through — that is how the service
   * cards and booking buttons stay server-rendered inside a client sequence.
   */
  slots?: Partial<Record<string, ReactNode>>;
  /** An act's buttons, keyed by act id. They belong with its copy. */
  actions?: Partial<Record<string, ReactNode>>;
}

/**
 * The scene, faded in once the car is there, and everything that can go wrong
 * with it. Whatever happens in here, the page keeps its copy and the fallback.
 */
function StageLayer({
  active,
  onCoveredChange,
  onPhase,
  onFailed,
}: {
  active: boolean;
  /** Whether the scene now hides the fallback completely. */
  onCoveredChange: (covered: boolean) => void;
  /** How far the car has got, for the intro curtain. */
  onPhase: (phase: StagePhase) => void;
  onFailed: () => void;
}) {
  const [carReady, setCarReady] = useState(false);
  const [rebuilds, setRebuilds] = useState(0);

  const handleReady = useCallback(() => {
    setCarReady(true);
    onPhase("ready");
  }, [onPhase]);
  const handleCompiling = useCallback(() => onPhase("compiling"), [onPhase]);
  const handleContextLost = useCallback(() => {
    onCoveredChange(false);
    setCarReady(false);
    setRebuilds((count) => count + 1);
  }, [onCoveredChange]);

  const exhausted = rebuilds > MAX_REBUILDS;
  useEffect(() => {
    if (exhausted) onFailed();
  }, [exhausted, onFailed]);

  // Reduced motion switched on mid-visit takes the stage away again.
  useEffect(() => () => onCoveredChange(false), [onCoveredChange]);

  if (exhausted) return null;
  return (
    <div
      className={cn(
        "absolute inset-0 transition-opacity duration-700",
        carReady ? "opacity-100" : "opacity-0",
      )}
      onTransitionEnd={() => onCoveredChange(carReady)}
    >
      <StageBoundary onError={onFailed}>
        <PaintStage
          key={rebuilds}
          active={active}
          onReady={handleReady}
          onCompiling={handleCompiling}
          onContextLost={handleContextLost}
          onRefused={onFailed}
        />
      </StageBoundary>
    </div>
  );
}

function ActPanel({
  act,
  index,
  slot,
  actions,
  roomy,
}: {
  act: CinemaAct;
  index: number;
  slot?: ReactNode;
  actions?: ReactNode;
  /** Leave room for the car below the copy, on a phone or an upright tablet. */
  roomy: boolean;
}) {
  // The opening act carries the page's h1; the rest are siblings under it.
  const Heading = index === 0 ? "h1" : "h2";
  const headingId = `${act.id}-heading`;

  return (
    <section
      id={act.id}
      aria-labelledby={headingId}
      {...{ [ACT_ATTRIBUTE]: "" }}
      // Drives the `car-room:` classes below — see globals.css.
      data-car-room={roomy ? "" : undefined}
      className={cn(
        "relative flex flex-col justify-center",
        // From md up, a full viewport per act is what gives the stage room to
        // move beside the copy. On a phone or an upright tablet the car sits
        // below it, so a staged act is the copy, then a clear window for the car. Without
        // a stage there is nothing to leave room for, and a phone gets compact
        // sections — except the hero, which fills the first screen regardless.
        index === 0 ? "min-h-svh py-28 md:py-32" : "py-20 md:min-h-svh md:py-32",
        "car-room:min-h-svh car-room:justify-start car-room:pb-10",
        // Clear of the sticky header — except the hero, which starts below it.
        index === 0 ? "car-room:pt-8" : "car-room:pt-20",
        // A sideways phone gets the desktop arrangement in half the height: the
        // hero fills what the header leaves, the rest start clear of it, and
        // below md all of them end clear of the StickyBookBar.
        index === 0
          ? "sideways:min-h-[calc(100svh-4rem)] sideways:pt-3"
          : "sideways:min-h-svh sideways:pt-20",
        "sideways:pb-20 md:sideways:pb-4",
      )}
    >
      <div className="mx-auto w-full max-w-container px-5 car-room:flex car-room:flex-col md:px-8">
        <div
          // With the car below it, this copy scrolls up across the lit bodywork
          // on its way to resting above it, so it carries its own dark ground,
          // out to both edges of the screen.
          className="car-room:relative car-room:isolate car-room:before:absolute car-room:before:-inset-x-5 car-room:before:-inset-y-12 car-room:before:-z-10 car-room:before:bg-[linear-gradient(180deg,transparent,color-mix(in_oklab,var(--color-surface)_88%,transparent)_3rem,color-mix(in_oklab,var(--color-surface)_88%,transparent)_calc(100%-3rem),transparent)] md:car-room:before:-inset-x-8"
          data-reveal
        >
          <div className="max-w-xl sideways:max-w-[50%]">
            <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-accent sideways:text-[11px] sideways:whitespace-nowrap">
              {act.eyebrow}
            </p>
            <Heading
              id={headingId}
              className={
                index === 0
                  ? "mt-5 text-display-sm font-medium tracking-tight text-fg text-balance car-room:mt-3 md:text-display lg:text-display-lg sideways:mt-2 sideways:text-[1.75rem] sideways:leading-[1.1]"
                  : "mt-5 text-3xl font-medium tracking-tight text-fg text-balance car-room:mt-3 md:text-[2.75rem] md:leading-[1.1] sideways:mt-2 sideways:text-2xl sideways:leading-[1.15]"
              }
            >
              {act.heading}
            </Heading>
            <div aria-hidden className="riflesso-line mt-7 w-24 car-room:mt-4 sideways:mt-2.5" />
            <p className="mt-6 text-lg leading-relaxed text-muted car-room:mt-4 md:text-xl sideways:mt-2.5 sideways:text-sm sideways:leading-normal">
              {act.body}
            </p>
          </div>
        </div>

        {/* With the car below the copy, a tablet has room for the buttons between
            them. A phone does not, so there they follow the car — and its
            StickyBookBar keeps booking on screen meanwhile. */}
        {actions && (
          <div className="mt-12 max-md:car-room:order-1 max-md:car-room:mt-0 md:car-room:mt-8 sideways:mt-4">
            {actions}
          </div>
        )}
        {/* The window for the car. Taller on a tablet when something follows it,
            so that starts below the car rather than on top of it. */}
        <div
          aria-hidden
          className={cn(
            "hidden h-[45svh] car-room:block noscript:hidden",
            slot && "md:car-room:h-[75svh]",
          )}
        />
        {slot && <div className="mt-12 car-room:mt-0 sideways:mt-6">{slot}</div>}
      </div>
    </section>
  );
}

/**
 * The scroll-driven homepage sequence: one sticky visual stage, seven acts of
 * real DOM copy scrolling over it.
 *
 * The copy is server-rendered and never depends on the stage — search engines,
 * reader modes, and no-JS visitors get the full narrative as ordinary
 * sections. The stage behind it is decoration that upgrades in when the device
 * can carry it.
 */
export function CinematicSequence({ acts, slots, actions }: CinematicSequenceProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const capability = useStageCapability();
  const [stageVisible, setStageVisible] = useState(true);
  // Development only: the tuner is showing its phone preview over this page.
  const [previewing, setPreviewing] = useState(false);
  const [covered, setCovered] = useState(false);
  const [failed, setFailed] = useState(false);
  const [intro, setIntro] = useState(false);
  const [phase, setPhase] = useState<StagePhase>("loading");

  // The layout follows the capability straight away; the download may wait,
  // unless the intro curtain is up and waiting for it.
  const cinematic = capability === "cinematic";
  const loading = useStageLoadTiming(cinematic, intro);
  const staged = loading && !failed;
  // Lifts the intro at once: there is no car to wait for.
  const noCar = failed || capability === "static";

  const handleVisibility = useCallback(
    (visible: boolean) => setStageVisible(visible),
    [],
  );
  const handleFailed = useCallback(() => setFailed(true), []);
  const handleIntro = useCallback(() => setIntro(true), []);
  // Whether the intro is covering the page. The hint beside the car waits for
  // it to lift, and so does the development tuner, which would cover it.
  const [introUp, setIntroUp] = useState(false);
  const handleIntroUp = useCallback((up: boolean) => setIntroUp(up), []);

  useKeepPlace(containerRef, capability);
  useScrollStory(containerRef, staged, handleVisibility);
  usePointerLight(staged);

  return (
    <div ref={containerRef} className="relative bg-surface">
      <IntroCurtain
        phase={phase}
        noCar={noCar}
        onShow={handleIntro}
        onUpChange={handleIntroUp}
      />
      {/* lvh, not svh: a phone's toolbar slides away on scroll, and a stage
          sized to the smaller viewport would stop short of the screen's edge. */}
      <div
        aria-hidden
        className="pointer-events-none sticky top-0 h-lvh w-full overflow-hidden"
      >
        {/* Stays until the car has faded in over it, so a slow connection
            shows a finished surface rather than an empty one. */}
        {!covered && <StageFallback />}
        {staged && (
          <StageLayer
            active={stageVisible && !previewing}
            onCoveredChange={setCovered}
            onPhase={setPhase}
            onFailed={handleFailed}
          />
        )}

        {/*
          Legibility scrim. From md up the copy sits in the left column, so the
          surface is darkened there and left clear on the right where the form
          sits — the contrast guarantee does not depend on what the scene
          renders. With the car below the copy, the copy carries its own ground
          (ActPanel) and this only settles the top of the screen.
        */}
        <div
          data-car-room={capability !== "static" ? "" : undefined}
          className={STAGE_SCRIM}
        />

        {/* After the intro, its instruction waits beside the car, above the
            scrim so nothing dims it. */}
        {intro && (
          <LightHint show={!introUp && phase === "ready" && staged && stageVisible} />
        )}
      </div>

      {StageTuner && staged && !introUp && <StageTuner onPreviewChange={setPreviewing} />}

      {/* Pulled back over the sticky stage so the acts scroll across it. */}
      <div className="relative -mt-[100lvh]">
        {acts.map((act, i) => (
          <ActPanel
            key={act.id}
            act={act}
            index={i}
            slot={slots?.[act.id]}
            actions={actions?.[act.id]}
            // The hero fills the first screen either way, and closing its gap
            // would shift the page in front of someone who just arrived.
            roomy={i === 0 || capability !== "static"}
          />
        ))}
      </div>
    </div>
  );
}
