"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState, type ReactNode } from "react";
import type { CinemaAct } from "@/lib/content/cinema";
import { cn } from "@/lib/utils";
import { useStageCapability } from "./capability";
import { usePointerLight } from "./light-input";
import { ACT_ATTRIBUTE, useScrollStory } from "./useScrollStory";
import { StageFallback } from "./StageFallback";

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

interface CinematicSequenceProps {
  acts: CinemaAct[];
  /**
   * Extra content rendered full-width beneath an act's copy, keyed by act id.
   * Server components can be passed straight through — that is how the service
   * cards and booking buttons stay server-rendered inside a client sequence.
   */
  slots?: Partial<Record<string, ReactNode>>;
}

function ActPanel({
  act,
  index,
  slot,
}: {
  act: CinemaAct;
  index: number;
  slot?: ReactNode;
}) {
  // The opening act carries the page's h1; the rest are siblings under it.
  const Heading = index === 0 ? "h1" : "h2";
  const headingId = `${act.id}-heading`;

  return (
    <section
      id={act.id}
      aria-labelledby={headingId}
      {...{ [ACT_ATTRIBUTE]: "" }}
      className={cn(
        "relative flex flex-col justify-center",
        // A full viewport per act is what gives the stage room to move behind
        // the copy. Below md there is no stage — `capability` can never be
        // "cinematic" under CINEMATIC_MIN_WIDTH — so reserving a screen per act
        // buys nothing and costs a screen of empty scrolling between each one.
        // The opening act keeps its height on every size: it is the hero, and
        // it should still fill the first screen.
        index === 0 ? "min-h-svh py-28 md:py-32" : "py-20 md:min-h-svh md:py-32",
      )}
    >
      <div className="mx-auto w-full max-w-container px-5 md:px-8">
        <div className="max-w-xl" data-reveal>
          <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-accent">
            {act.eyebrow}
          </p>
          <Heading
            id={headingId}
            className={
              index === 0
                ? "mt-5 text-display-sm font-medium tracking-tight text-fg text-balance md:text-display lg:text-display-lg"
                : "mt-5 text-3xl font-medium tracking-tight text-fg text-balance md:text-[2.75rem] md:leading-[1.1]"
            }
          >
            {act.heading}
          </Heading>
          <div aria-hidden className="riflesso-line mt-7 w-24" />
          <p className="mt-6 text-lg leading-relaxed text-muted md:text-xl">
            {act.body}
          </p>
        </div>

        {slot && <div className="mt-12">{slot}</div>}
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
export function CinematicSequence({ acts, slots }: CinematicSequenceProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const capability = useStageCapability();
  const [stageVisible, setStageVisible] = useState(true);

  const cinematic = capability === "cinematic";
  const handleVisibility = useCallback(
    (visible: boolean) => setStageVisible(visible),
    [],
  );
  useScrollStory(containerRef, cinematic, handleVisibility);
  usePointerLight(cinematic);

  return (
    <div ref={containerRef} className="relative bg-surface">
      <div
        aria-hidden
        className="pointer-events-none sticky top-0 h-svh w-full overflow-hidden"
      >
        {cinematic ? (
          <>
            {/* The canvas renders with alpha, so this gradient is what the form
                is read against. Kept in CSS rather than in the scene: free to
                render, and one place to tune the separation. */}
            <div className="stage-backdrop absolute inset-0" />
            <PaintStage active={stageVisible} />
          </>
        ) : (
          <StageFallback />
        )}

        {/*
          Legibility scrim. Copy sits in the left column, so the surface is
          darkened there and left clear on the right where the form sits —
          the contrast guarantee does not depend on what the scene renders.
        */}
        <div
          className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-surface)_0%,color-mix(in_oklab,var(--color-surface)_82%,transparent)_45%,transparent_100%)] md:bg-[linear-gradient(100deg,var(--color-surface)_0%,var(--color-surface)_38%,color-mix(in_oklab,var(--color-surface)_92%,transparent)_54%,transparent_82%)]"
        />
      </div>

      {StageTuner && cinematic && <StageTuner />}

      {/* Pulled back over the sticky stage so the acts scroll across it. */}
      <div className="relative -mt-[100svh]">
        {acts.map((act, i) => (
          <ActPanel key={act.id} act={act} index={i} slot={slots?.[act.id]} />
        ))}
      </div>
    </div>
  );
}
