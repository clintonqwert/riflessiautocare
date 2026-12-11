import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSettle, settleTarget, type SettleSource } from "./settle";

// Act tops in page pixels, a 900px viewport apart, settling within 225px.
const acts = [65, 965, 1865, 2765];
const reach = 225;

describe("settleTarget", () => {
  it("glides onto an act just ahead in the direction of travel", () => {
    expect(settleTarget(800, 1, acts, reach)).toBe(965);
    expect(settleTarget(2050, -1, acts, reach)).toBe(1865);
  });

  it("never pulls the reader back past where they stopped", () => {
    // Scrolled gently down from the hero and paused to read: stays put.
    expect(settleTarget(165, 1, acts, reach)).toBeNull();
    // Scrolled up a little past an act's top: stays put.
    expect(settleTarget(900, -1, acts, reach)).toBeNull();
  });

  it("stays put when no act is within reach", () => {
    expect(settleTarget(500, 1, acts, reach)).toBeNull();
    expect(settleTarget(3200, 1, acts, reach)).toBeNull();
  });

  it("leaves a reader already on an act where they are", () => {
    expect(settleTarget(965, 1, acts, reach)).toBeNull();
    expect(settleTarget(965.4, -1, acts, reach)).toBeNull();
  });

  it("treats the reach as inclusive", () => {
    expect(settleTarget(965 - reach, 1, acts, reach)).toBe(965);
  });

  it("does nothing without a direction or without acts", () => {
    expect(settleTarget(800, 0, acts, reach)).toBeNull();
    expect(settleTarget(800, 1, [], reach)).toBeNull();
  });
});

/**
 * A stand-in for Lenis that emits the same sequences Lenis does
 * (node_modules/lenis/dist/lenis.mjs 1.3.25):
 * - a wheel animation emits "smooth" frames, then a completion frame after
 *   `reset()`, with `isScrolling: false`;
 * - keyboard and scrollbar scrolls emit "native" frames;
 * - every wheel or touch input emits "virtual-scroll" first, whether or not
 *   it goes on to move the page.
 */
class FakeLenis implements SettleSource {
  scroll = 0;
  /** Set once the page has been moved without Lenis noticing. */
  private swallowed: number | null = null;
  get actualScroll() {
    return this.swallowed ?? this.scroll;
  }
  direction: 1 | -1 | 0 = 0;
  isScrolling: boolean | "smooth" | "native" = false;
  glides: { target: number; onComplete: () => void }[] = [];
  private listeners = { scroll: new Set<() => void>(), "virtual-scroll": new Set<() => void>() };

  on(event: "scroll" | "virtual-scroll", callback: () => void) {
    this.listeners[event].add(callback);
    return () => this.listeners[event].delete(callback);
  }
  scrollTo(target: number, options: { duration: number; onComplete: () => void }) {
    this.glides.push({ target, onComplete: options.onComplete });
  }
  listenerCount() {
    return this.listeners.scroll.size + this.listeners["virtual-scroll"].size;
  }

  private emit() {
    for (const callback of this.listeners.scroll) callback();
  }
  /** A wheel or touch input, before Lenis decides whether to act on it. */
  gesture() {
    for (const callback of this.listeners["virtual-scroll"]) callback();
  }
  /** A wheel animation from here to `to`, ending in Lenis's completion frame. */
  wheel(to: number, { lastStepStill = false } = {}) {
    this.gesture();
    const from = this.scroll;
    const steps = 5;
    for (let i = 1; i <= steps; i++) {
      const next = from + ((to - from) * i) / steps;
      this.direction = Math.sign(next - this.scroll) as 1 | -1 | 0;
      this.scroll = next;
      this.isScrolling = "smooth";
      this.emit();
    }
    // The default easing clamps to 1 just before the end, so the last frame
    // can arrive with no movement at all: direction 0.
    if (lastStepStill) {
      this.direction = 0;
      this.emit();
    }
    this.isScrolling = false;
    this.emit();
  }
  /**
   * Plays the most recent glide the way Lenis runs a programmatic scrollTo:
   * "smooth" frames with no user gesture, the completion frame, then
   * onComplete.
   */
  runGlide() {
    const glide = this.glides[this.glides.length - 1];
    const from = this.scroll;
    for (let i = 1; i <= 4; i++) {
      const next = from + ((glide.target - from) * i) / 4;
      this.direction = Math.sign(next - this.scroll) as 1 | -1 | 0;
      this.scroll = next;
      this.isScrolling = "smooth";
      this.emit();
    }
    this.isScrolling = false;
    this.emit();
    glide.onComplete();
  }
  /** A keyboard or scrollbar jump whose one scroll event Lenis ignored. */
  swallowedNative(to: number) {
    this.swallowed = to;
  }
  /** A keyboard or scrollbar scroll to `to`. */
  native(to: number) {
    this.direction = Math.sign(to - this.scroll) as 1 | -1 | 0;
    this.scroll = to;
    this.isScrolling = "native";
    this.emit();
  }
}

describe("createSettle", () => {
  const acts = [65, 965, 1865, 2765];
  let lenis: FakeLenis;
  let settle: ReturnType<typeof createSettle>;

  beforeEach(() => {
    vi.useFakeTimers();
    lenis = new FakeLenis();
    settle = createSettle(lenis, {
      acts: () => acts,
      reach: () => 225,
      delay: 220,
      duration: 0.9,
    });
  });
  afterEach(() => {
    settle.destroy();
    vi.useRealTimers();
  });

  it("glides onto an act when a wheel scroll stops just short of it", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    vi.advanceTimersByTime(220);
    expect(lenis.glides.map((g) => g.target)).toEqual([965]);
  });

  it("waits for the scroll to be still before deciding", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    vi.advanceTimersByTime(200);
    expect(lenis.glides).toHaveLength(0);
  });

  it("still glides when Lenis's last frame reports direction 0", () => {
    lenis.scroll = 2465;
    lenis.wheel(2565, { lastStepStill: true });
    vi.advanceTimersByTime(220);
    expect(lenis.glides.map((g) => g.target)).toEqual([2765]);
  });

  it("is not armed by a gesture that never scrolls", () => {
    // Wheel up at the very top, a horizontal swipe, a tap: Lenis reports the
    // input, then moves nothing.
    lenis.gesture();
    vi.advanceTimersByTime(20_000);
    // Then a keyboard scroll that stops 105px short of act 2.
    lenis.native(860);
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(0);
  });

  it("never settles a keyboard or scrollbar scroll", () => {
    lenis.native(1715);
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(0);
  });

  it("lets a keyboard or scrollbar scroll overrule a wheel scroll that just ended", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    lenis.native(840);
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(0);
  });

  it("leaves a jump that Lenis never noticed where it landed", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    lenis.swallowedNative(2000);
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(0);
  });

  it("is disarmed by cancel(), for key and pointer presses", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    settle.cancel();
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(0);
  });

  it("does not re-arm on the frames of its own glide", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    vi.advanceTimersByTime(220);
    // The glide's own frames are "smooth" too, and must not start another.
    lenis.runGlide();
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(1);
    expect(lenis.scroll).toBe(965);
  });

  it("hands control back when the reader scrolls during a glide", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    vi.advanceTimersByTime(220);
    expect(lenis.glides).toHaveLength(1);
    // The reader wheels on mid-glide. Lenis abandons the glide, so its
    // onComplete never fires; the next stop near an act must settle again.
    lenis.scroll = 880;
    lenis.wheel(1700);
    vi.advanceTimersByTime(220);
    expect(lenis.glides.map((g) => g.target)).toEqual([965, 1865]);
  });

  it("stops listening when destroyed", () => {
    lenis.scroll = 700;
    lenis.wheel(800);
    settle.destroy();
    vi.advanceTimersByTime(1_000);
    expect(lenis.glides).toHaveLength(0);
    expect(lenis.listenerCount()).toBe(0);
  });
});
