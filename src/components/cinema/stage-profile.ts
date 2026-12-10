/**
 * Which set of camera positions and scroll feel the stage uses.
 *
 * "phone" is composed for the car sitting below the copy on a tall screen;
 * "desktop" for the car beside it. A tablet is a "phone" held upright and a
 * "desktop" on its side.
 */
export type StageProfile = "phone" | "desktop";

/**
 * Below Tailwind's `md`, or an upright screen up to the size of a large tablet.
 * The `car-room` variant in globals.css uses the same query and must match, so
 * the camera and the layout always switch together. In rem, like Tailwind's
 * breakpoints, for visitors whose browser font size is not 16px.
 */
export const PHONE_QUERY =
  "not all and (min-width: 48rem), (orientation: portrait) and (max-width: 64rem)";

export function detectStageProfile(): StageProfile {
  if (typeof window === "undefined") return "desktop";
  return window.matchMedia(PHONE_QUERY).matches ? "phone" : "desktop";
}
