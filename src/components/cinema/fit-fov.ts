/**
 * Keeps the car in frame on screens narrower than its camera positions were
 * composed for.
 *
 * A camera's field of view is vertical, so a narrower screen crops the sides.
 * Below `composedAspect` this widens the view just enough to keep the same
 * width of scene visible; at or above it, the field of view is untouched.
 *
 * @param fov Vertical field of view, degrees.
 * @param aspect The canvas's width ÷ height.
 * @param composedAspect The narrowest aspect the positions are framed for.
 */
export function fitFov(fov: number, aspect: number, composedAspect: number): number {
  // A hidden canvas has no size, and 0 / 0 is not an aspect.
  if (!(aspect > 0) || aspect >= composedAspect) return fov;
  const half = Math.tan((fov * Math.PI) / 360);
  return (Math.atan((half * composedAspect) / aspect) * 360) / Math.PI;
}
