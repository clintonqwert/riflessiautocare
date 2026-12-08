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
