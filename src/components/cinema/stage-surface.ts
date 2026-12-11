/**
 * The legibility scrim over the homepage stage, shared by the stage itself
 * (CinematicSequence) and the intro curtain, so the intro sits on exactly the
 * surface the car is revealed against.
 *
 * From md up the copy sits in the left column, so the surface is darkened there
 * and left clear on the right where the car sits. With the car below the copy
 * (`car-room`, which needs `data-car-room` on the element) it only settles the
 * top of the screen. A sideways phone darkens the left half.
 */
export const STAGE_SCRIM =
  "absolute inset-0 bg-[linear-gradient(180deg,var(--color-surface)_0%,color-mix(in_oklab,var(--color-surface)_82%,transparent)_45%,transparent_100%)] md:bg-[linear-gradient(100deg,var(--color-surface)_0%,var(--color-surface)_38%,color-mix(in_oklab,var(--color-surface)_92%,transparent)_54%,transparent_82%)] car-room:bg-[linear-gradient(180deg,var(--color-surface)_0%,color-mix(in_oklab,var(--color-surface)_70%,transparent)_35%,transparent_55%)] sideways:bg-[linear-gradient(90deg,var(--color-surface)_0%,color-mix(in_oklab,var(--color-surface)_92%,transparent)_38%,transparent_66%)]";
