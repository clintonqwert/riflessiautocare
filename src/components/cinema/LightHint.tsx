"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** The least time it stays readable before moving the light dismisses it, ms. */
const SHORTEST_MS = 1500;
/** The longest it stays if the light is never moved, ms. */
const LONGEST_MS = 6000;
/** Matches the stage's own fade. */
const FADE_MS = 700;

type Stage = "waiting" | "shown" | "leaving" | "gone";

/**
 * The intro's instruction, repeated beside the car once the intro has lifted
 * and the car is on stage: the instruction then sits next to the thing it
 * describes, and nobody is held on the intro long enough to read it there. It
 * also means the text the intro showed on a timer is not lost when it lifts.
 *
 * It goes once the visitor moves the light or scrolls, but not in its first moments: a
 * cursor still moving from the intro would otherwise dismiss it unseen. It
 * also goes after LONGEST_MS. Shown once; the page never brings it back.
 *
 * Decorative like the stage it sits on (inside its aria-hidden layer): the
 * light play is a pointer interaction, so there is nothing here for a screen
 * reader to act on.
 */
export function LightHint({ show }: { show: boolean }) {
  const [stage, setStage] = useState<Stage>("waiting");

  // A one-way latch, set during render: "waiting" becomes "shown" the first
  // time `show` is true, and stays so if `show` drops again afterwards.
  if (show && stage === "waiting") setStage("shown");
  const current = stage;

  useEffect(() => {
    if (current !== "shown") return;
    const leave = () => setStage("leaving");
    let ready = false;
    const readable = setTimeout(() => {
      ready = true;
    }, SHORTEST_MS);
    const longest = setTimeout(leave, LONGEST_MS);
    const onMove = (event: PointerEvent | TouchEvent) => {
      if (ready && (!("pointerType" in event) || event.pointerType !== "touch")) leave();
    };
    // A scroll means the visitor has moved on, and the hint is fixed to the
    // window, so it would otherwise follow them down the page.
    const onScroll = () => {
      if (ready) leave();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(readable);
      clearTimeout(longest);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchmove", onMove);
    };
  }, [current]);

  useEffect(() => {
    if (current !== "leaving") return;
    const timer = setTimeout(() => setStage("gone"), FADE_MS);
    return () => clearTimeout(timer);
  }, [current]);

  if (current === "waiting" || current === "gone") return null;

  return (
    <p
      // Drives the car-room: classes, like the rest of the stage.
      data-car-room=""
      className={cn(
        "fixed bottom-[6.5rem] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-pill border border-line-strong bg-surface/75 px-4 py-2 text-sm text-fg backdrop-blur-md",
        "motion-safe:animate-[fadeUp_700ms_ease-out_both] transition-opacity duration-700",
        // Below the car beside the copy on wide screens, and on a sideways
        // phone, where the car sits on the right. Under the car's window, above
        // the booking bar, on a phone; an upright tablet has no bar. Fixed to
        // the window rather than the stage: the stage starts below the header
        // until it sticks, and is lvh tall on a phone, so its bottom can sit
        // under the browser's toolbar.
        "md:bottom-12 md:left-[68%] md:car-room:bottom-16 md:car-room:left-1/2 sideways:bottom-20 md:sideways:bottom-5 sideways:left-[76%]",
        current === "leaving" && "opacity-0",
      )}
    >
      <span className="pointer-coarse:hidden">Move your cursor and the light follows</span>
      <span className="hidden pointer-coarse:inline">Drag a finger and the light follows</span>
    </p>
  );
}
