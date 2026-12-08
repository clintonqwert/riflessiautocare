"use client";

import { useEffect, useRef, type RefObject } from "react";
import { applyHolds } from "./holds";
import { stageProgress } from "./scroll-progress";
import { settleTarget } from "./settle";

/** Marks each act's section, so the holds and the settle can measure it. */
export const ACT_ATTRIBUTE = "data-act";

/**
 * How far ahead an act can be, as a share of the viewport, for a stopped
 * scroll to glide onto it. See settle.ts — the glide only ever goes forward.
 */
const SETTLE_REACH = 0.25;
/** How long the page has to be still before it settles, in ms. */
const SETTLE_DELAY = 220;
/** Length of the settling glide, in seconds. */
const SETTLE_DURATION = 0.9;

/**
 * Drives the sequence from scroll position.
 *
 * GSAP ScrollTrigger owns progress; Lenis owns the feel of the scroll itself,
 * and settles the page onto an act when a scroll stops just short of one. Both
 * are dynamically imported so they land in the same lazy chunk as the scene —
 * a visitor on the static fallback never downloads either.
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

    void (async () => {
      // The stage config rides in this lazy chunk too (the scene imports it
      // anyway). A static import here would put it, and the act content it
      // reads, in the homepage bundle every phone downloads.
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }, { stageConfig }] =
        await Promise.all([
          import("lenis"),
          import("gsap"),
          import("gsap/ScrollTrigger"),
          import("./stage-config"),
        ]);
      if (disposed) return;

      gsap.registerPlugin(ScrollTrigger);

      const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
      const tick = (time: number) => lenis.raf(time * 1000);

      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      // GSAP's lag smoothing fights Lenis' own frame pacing.
      gsap.ticker.lagSmoothing(0);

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

      // Settling. Only a wheel or touch gesture arms it (Lenis reports those as
      // "virtual-scroll"); keyboard and scrollbar scrolling never move the page
      // anywhere it was not sent. Any new gesture also cancels a glide in
      // progress — the visitor always has the last word.
      let gesture = false;
      let settling = false;
      let settleTimer: ReturnType<typeof setTimeout> | undefined;

      const onGesture = () => {
        gesture = true;
        settling = false;
      };
      const onScroll = () => {
        if (!gesture || settling) return;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          gesture = false;
          const target = settleTarget(
            lenis.scroll,
            lenis.direction,
            actTops,
            window.innerHeight * SETTLE_REACH,
          );
          if (target === null) return;
          settling = true;
          lenis.scrollTo(target, {
            duration: SETTLE_DURATION,
            onComplete: () => {
              settling = false;
            },
          });
        }, SETTLE_DELAY);
      };
      lenis.on("virtual-scroll", onGesture);
      lenis.on("scroll", onScroll);

      teardown = () => {
        clearTimeout(settleTimer);
        trigger.kill();
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    })();

    return () => {
      disposed = true;
      observer.disconnect();
      teardown();
    };
  }, [containerRef, enabled]);
}
