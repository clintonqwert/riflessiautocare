/**
 * Which set of camera positions and scroll feel the stage uses.
 *
 * "phone" is composed for the car sitting below the copy on a tall screen;
 * "desktop" for the car beside it. A phone or a tablet held upright is a
 * "phone"; turned sideways, either of them is a "desktop".
 */
export type StageProfile = "phone" | "desktop";

/**
 * A phone turned sideways: wide enough for the car beside the copy, but far
 * shorter than the desktop layout assumes. The `sideways` variant in globals.css
 * uses the same query and must match. The minimum width keeps a phone running
 * two apps at once out of it — that is short, but not wide.
 */
export const SIDEWAYS_QUERY =
  "(pointer: coarse) and (orientation: landscape) and (min-width: 30rem) and (max-height: 500px)";

/**
 * Below Tailwind's `md` unless it is a sideways phone, or an upright screen up
 * to the size of a large tablet. The `car-room` variant in globals.css uses the
 * same query and must match, so the camera and the layout always switch
 * together. In rem, like Tailwind's breakpoints, for visitors whose browser
 * font size is not 16px.
 */
export const PHONE_QUERY =
  `(width < 48rem) and (not (${SIDEWAYS_QUERY})), (orientation: portrait) and (max-width: 64rem)`;

/** Client-only. */
export function isSidewaysPhone(): boolean {
  return window.matchMedia(SIDEWAYS_QUERY).matches;
}

export function detectStageProfile(): StageProfile {
  if (typeof window === "undefined") return "desktop";
  return window.matchMedia(PHONE_QUERY).matches ? "phone" : "desktop";
}
