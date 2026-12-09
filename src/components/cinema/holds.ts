/**
 * Soft holds: the camera rests on each act while its copy is on screen.
 *
 * Raw scroll progress runs evenly from 0 to 1 across the sequence. This remaps
 * it so that a band of scroll around each act's position returns that act's
 * pose exactly — the camera stops moving, and the visitor has a still car to
 * play the light across. Between those bands the camera travels as before.
 *
 * Scrolling itself is never blocked. A hold is a flat stretch in the mapping,
 * not a lock on the page, so the booking form is always one scroll away.
 *
 * Pure and allocation-free: it runs on every scroll update.
 */

/**
 * The most of each gap a hold may take. Below 1 so there is always some travel
 * between two acts; the Stage Tuner's slider stops here too.
 */
export const MAX_HOLD = 0.9;

/**
 * @param progress Raw scroll progress through the sequence, 0 → 1.
 * @param stations The progress value at which each act's section reaches the
 *   top of the viewport, ascending, one per act. Measured from the DOM because
 *   acts are not evenly spaced — an act carrying a slot is taller.
 * @param hold Share of the scroll between two neighbouring acts spent resting,
 *   split evenly between the act it leaves and the act it reaches. 0 is no rest.
 * @returns Progress in the evenly spaced space `samplePose` reads, where act
 *   `i` of `n` sits at `i / (n − 1)`.
 */
export function applyHolds(
  progress: number,
  stations: readonly number[],
  hold: number,
): number {
  const p = Math.min(Math.max(progress, 0), 1);
  const count = stations.length;
  // Not measured yet, or nothing to hold between.
  if (count < 2) return p;

  const last = count - 1;
  if (p <= stations[0]) return 0;
  if (p >= stations[last]) return 1;

  const h = Math.min(Math.max(hold, 0), MAX_HOLD);

  let i = last - 1;
  while (i > 0 && p < stations[i]) i--;

  const from = stations[i];
  const gap = stations[i + 1] - from;
  if (gap <= 0) return (i + 1) / last;

  // The rest after act i ends here; the rest before act i + 1 starts there.
  const leave = from + (gap * h) / 2;
  const arrive = stations[i + 1] - (gap * h) / 2;

  if (p <= leave) return i / last;
  if (p >= arrive) return (i + 1) / last;
  return (i + (p - leave) / (arrive - leave)) / last;
}
