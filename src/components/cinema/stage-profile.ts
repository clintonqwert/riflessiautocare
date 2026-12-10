/**
 * Which set of camera positions and scroll feel the stage uses.
 *
 * "phone" is composed for the car sitting below the copy on a narrow screen;
 * "desktop" for the car beside it. Tablets use "desktop".
 */
export type StageProfile = "phone" | "desktop";

/**
 * Below Tailwind's `md`, written the way Tailwind writes it so the camera and
 * the layout always switch at the same width — including for a visitor whose
 * browser font size is not 16px.
 */
export const PHONE_QUERY = "not all and (min-width: 48rem)";

export function detectStageProfile(): StageProfile {
  if (typeof window === "undefined") return "desktop";
  return window.matchMedia(PHONE_QUERY).matches ? "phone" : "desktop";
}
