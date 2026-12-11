/** What to ask of the camera to draw a picture into part of the canvas. */
export interface SidewaysView {
  /** Vertical field of view for the whole canvas, degrees. */
  fov: number;
  /** How far the picture moves right and down from the centre, px. */
  right: number;
  down: number;
}

/** NavBar's height, and StickyBookBar's on a sideways phone, px. */
const HEADER = 65;
const BOOK_BAR = 65;
/** StickyBookBar goes away from Tailwind's `md` up. */
const BOOK_BAR_BELOW = 768;

/** The screen shape the desktop positions were composed on, width ÷ height. */
const COMPOSED_FRAME = 1.6;

/**
 * Places the desktop picture on a phone turned sideways.
 *
 * The desktop positions put the car right of centre on a screen where the header
 * is a sliver. A sideways phone is much wider for its height and the header is a
 * fifth of it, so the same camera puts the car under the copy with its roof cut
 * off. This fits the desktop picture between the bars, against the right-hand
 * edge — so the phone needs no camera positions of its own, and retuning the
 * desktop ones retunes it too.
 */
export function sidewaysView(fov: number, width: number, height: number): SidewaysView {
  const bar = width < BOOK_BAR_BELOW ? BOOK_BAR : 0;
  const clear = height - HEADER - bar;
  // A hidden canvas has no size yet.
  if (!(clear > 0)) return { fov, right: 0, down: 0 };
  const half = Math.tan((fov * Math.PI) / 360);
  return {
    fov: (Math.atan((half * height) / clear) * 360) / Math.PI,
    right: Math.max(0, (width - clear * COMPOSED_FRAME) / 2),
    down: (HEADER - bar) / 2,
  };
}
