"use client";

import { useEffect, useRef, type RefObject } from "react";
import { isTouchDevice } from "./capability";
import { applyHolds } from "./holds";
import { stageProgress } from "./scroll-progress";
import { createSettle } from "./settle";
import { detectStageProfile } from "./stage-profile";

/** Marks each act's section, so the holds and the settle can measure it. */
export const ACT_ATTRIBUTE = "data-act";

/**
 * How far ahead an act can be, as a share of the viewport, for a stopped
 * wheel scroll to glide onto it. See settle.ts — the glide only ever goes
 * forward, and only a wheel scroll is ever settled.
 */
const SETTLE_REACH = 0.25;
/** How long a wheel scroll has to be still before it settles, in ms. */
const SETTLE_DELAY = 220;
/** Length of the settling glide, in seconds. */
const SETTLE_DURATION = 0.9;

/**
 * Drives the sequence from scroll position.
 *
 * GSAP ScrollTrigger owns progress; with a mouse or trackpad, Lenis owns the
 * feel of the scroll itself, and settles the page onto an act when a scroll
 * stops just short of one. Both are dynamically imported — a visitor on the
 * static fallback never downloads either.
 *
 * Touch devices, and any window on the phone layout, keep native scrolling and
 * never download Lenis. Gliding the page at the end of a flick means fighting
 * the phone's own momentum and the visitor's thumb; the holds alone give them
 * a still car to light.
 *
 * Raw progress passes through `applyHolds` before the stage reads it, so the
 * camera rests on each act while its copy is on screen (see holds.ts).
 *
 * Lenis runs only while this sequence is mounted, which means it is scoped to
 * the homepage. Every other route keeps native scrolling, and native scrolling
 * is what assistive tech and "find in page" behave best with.
 */
export function useScrollStory(
  containerRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onVisibilityChange: (visible: boolean) => void,
): void {
  // Held in a ref so a new callback identity never tears down the driver.
  const onVisibility = useRef(onVisibilityChange);
  useEffect(() => {
    onVisibility.current = onVisibilityChange;
  }, [onVisibilityChange]);

  useEffect(() => {
    const container = containerRef.current;
    // `enabled` is false on the static fallback, so neither Lenis nor GSAP is
    // ever fetched for visitors who are not getting the scene.
    if (!container || !enabled) return;

    let disposed = false;
    let teardown = () => {};

    // Visibility is observed directly rather than inferred from the trigger,
    // so the render loop stops the moment the sequence leaves the viewport.
    const observer = new IntersectionObserver(
      ([entry]) => onVisibility.current(entry.isIntersecting),
      { rootMargin: "10% 0px" },
    );
    observer.observe(container);

    const start = async () => {
      const native = isTouchDevice() || detectStageProfile() === "phone";
      // The stage config rides in a lazy chunk too (the scene imports it
      // anyway). A static import here would put it, and the act content it
      // reads, in the homepage bundle every visitor downloads.
      const [{ gsap }, { ScrollTrigger }, { stageConfig }, lenisModule] =
        await Promise.all([
          import("gsap"),
          import("gsap/ScrollTrigger"),
          import("./stage-config"),
          native ? null : import("lenis"),
        ]);
      if (disposed) return;

      gsap.registerPlugin(ScrollTrigger);

      const acts = Array.from(
        container.querySelectorAll<HTMLElement>(`[${ACT_ATTRIBUTE}]`),
      );

      // Where each act sits: as a share of the sequence's progress (the point
      // at which its section's top reaches the top of the viewport), and as a
      // page position to settle onto. Re-measured on every ScrollTrigger
      // refresh, which covers resizes and late layout shifts.
      let stations: number[] = [];
      let actTops: number[] = [];
      const measure = (distance: number) => {
        const top = container.getBoundingClientRect().top;
        const offsets = acts.map((act) => act.getBoundingClientRect().top - top);
        stations =
          distance > 0
            ? offsets.map((offset) => Math.min(Math.max(offset / distance, 0), 1))
            : [];
        const containerTop = top + window.scrollY;
        actTops = offsets.map((offset) => containerTop + offset);
      };
      const publish = (progress: number) => {
        stageProgress.current = applyHolds(
          progress,
          stations,
          stageConfig.interaction.hold,
        );
      };

      // Before the trigger, so Lenis is running when it first measures.
      const lenis = lenisModule
        ? new lenisModule.default({ duration: 1.05, smoothWheel: true })
        : null;

      const trigger = ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        onRefresh: (self) => {
          measure(self.end - self.start);
          // Also covers a page that loads already scrolled into the sequence.
          publish(self.progress);
        },
        onUpdate: (self) => publish(self.progress),
      });

      if (!lenis) {
        teardown = () => trigger.kill();
        return;
      }

      const tick = (time: number) => lenis.raf(time * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      // GSAP's lag smoothing fights Lenis' own frame pacing.
      gsap.ticker.lagSmoothing(0);

      // Settling: only a wheel scroll that Lenis is animating arms it, and a
      // keyboard, scrollbar or touch scroll disarms it — those always land
      // exactly where they were sent. Any wheel or touch during a glide hands
      // control back to the visitor. The state machine and why it is shaped
      // this way live in settle.ts, where the tests can reach it.
      const settle = createSettle(lenis, {
        acts: () => actTops,
        reach: () => window.innerHeight * SETTLE_REACH,
        delay: SETTLE_DELAY,
        duration: SETTLE_DURATION,
      });
      // A key or a pointer press (the scrollbar, a link, a tap) is the
      // visitor doing something else; a pending settle must not follow it.
      const disarm = () => settle.cancel();
      window.addEventListener("keydown", disarm);
      window.addEventListener("pointerdown", disarm);

      teardown = () => {
        window.removeEventListener("keydown", disarm);
        window.removeEventListener("pointerdown", disarm);
        settle.destroy();
        trigger.kill();
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    };
    // If a chunk fails to download the page simply keeps native scrolling, and
    // the car rests on its opening position.
    start().catch(() => {});

    return () => {
      disposed = true;
      observer.disconnect();
      teardown();
    };
  }, [containerRef, enabled]);
}
