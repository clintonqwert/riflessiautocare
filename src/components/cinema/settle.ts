/**
 * Where a stopped scroll should settle, or `null` to leave it where it is.
 *
 * Forward-only: the page glides onto an act only if that act lies ahead of the
 * reader in the direction they were scrolling, and within `reach`. It never
 * pulls anyone back past the point they chose to stop at — a gentle scroll
 * followed by a pause to read stays exactly where it was. That is the
 * difference from a plain "snap to nearest", which drags slow readers back to
 * the act they are trying to leave.
 *
 * @param scroll Where the page stopped, in page pixels.
 * @param direction The direction of the scroll that just ended: 1 down, −1 up.
 * @param acts Each act's top, in page pixels.
 * @param reach How far ahead an act can be and still be settled onto, px.
 */
export function settleTarget(
  scroll: number,
  direction: number,
  acts: readonly number[],
  reach: number,
): number | null {
  if (direction === 0) return null;
  const sign = Math.sign(direction);

  let target: number | null = null;
  let nearest = Infinity;
  for (const top of acts) {
    // Positive when the act is still ahead in the direction of travel.
    const ahead = (top - scroll) * sign;
    // Under a pixel is already there; rounding is not worth a glide.
    if (ahead >= 1 && ahead <= reach && ahead < nearest) {
      nearest = ahead;
      target = top;
    }
  }
  return target;
}

/**
 * The parts of Lenis the settle needs. Lenis satisfies it as-is; tests drive it
 * with a fake.
 */
export interface SettleSource {
  readonly scroll: number;
  /** Where the page really is. Lenis's own `scroll` can lag behind it. */
  readonly actualScroll: number;
  readonly direction: number;
  /**
   * "smooth" while Lenis animates a wheel scroll (or a `scrollTo`), "native"
   * for keyboard, scrollbar and touch scrolling, false at rest. Lenis sets it
   * before every "scroll" event it emits.
   */
  readonly isScrolling: boolean | "smooth" | "native";
  on(event: "scroll", callback: () => void): () => void;
  on(event: "virtual-scroll", callback: () => void): () => void;
  scrollTo(
    target: number,
    options: { duration: number; onComplete: () => void },
  ): void;
}

export interface SettleOptions {
  /** Each act's top in page pixels. Read at decision time — it is re-measured. */
  acts: () => readonly number[];
  /** How far ahead an act may be and still be settled onto, px. */
  reach: () => number;
  /** How long a wheel scroll has to be still before the decision, ms. */
  delay: number;
  /** Length of the glide, seconds. */
  duration: number;
}

/**
 * Settles the page onto an act when a wheel scroll stops just short of one.
 *
 * Armed only by scrolling Lenis is animating ("smooth") — never by the bare
 * input event. Lenis reports every wheel and touch input as "virtual-scroll",
 * including ones that move nothing (a wheel up at the very top, a sideways
 * swipe, a tap); arming on those left the settle waiting to grab the next
 * keyboard or scrollbar scroll. A "native" scroll disarms it, so keyboard,
 * scrollbar and touch scrolling always land exactly where they were sent.
 *
 * The direction is the last non-zero one seen while armed. Lenis's own last
 * frame can report 0 — its default easing reaches 1 a few milliseconds before
 * the animation ends — and reading the direction then dropped about one stop
 * in eight.
 *
 * `cancel()` disarms without deciding; the caller wires it to key and pointer
 * presses.
 */
export function createSettle(source: SettleSource, options: SettleOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let direction = 0;
  let gliding = false;

  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
    direction = 0;
  };

  const decide = () => {
    const travel = direction;
    cancel();
    // Lenis ignores one native scroll event after each of its animations, so a
    // keyboard, scrollbar or "find in page" jump landing just then reaches the
    // page but not Lenis. The reader has moved on; leave them where they went.
    if (Math.abs(source.actualScroll - source.scroll) > 1) return;
    const target = settleTarget(source.scroll, travel, options.acts(), options.reach());
    if (target === null) return;
    gliding = true;
    source.scrollTo(target, {
      duration: options.duration,
      onComplete: () => {
        gliding = false;
      },
    });
  };

  const offScroll = source.on("scroll", () => {
    // Its own glide animates as "smooth" too; that must not arm another.
    if (gliding) return;
    if (source.isScrolling === "native") {
      cancel();
      return;
    }
    if (source.isScrolling !== "smooth") return; // Lenis at rest, or its completion frame
    if (source.direction !== 0) direction = source.direction;
    clearTimeout(timer);
    timer = setTimeout(decide, options.delay);
  });

  // A wheel or touch during a glide means the reader has taken over: Lenis
  // abandons the glide, so its onComplete never runs.
  const offGesture = source.on("virtual-scroll", () => {
    gliding = false;
  });

  return {
    cancel,
    destroy() {
      cancel();
      offScroll();
      offGesture();
    },
  };
}
