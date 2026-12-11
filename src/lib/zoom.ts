// Zoom math for the full-screen photo viewer. Plain functions marked as worklets so
// they run on the UI thread during gestures, and can be unit tested in Node.
// Points are measured from the center of the viewer; `t` is the photo's translation.

export type Pt = { x: number; y: number };

export const MAX_ZOOM = 6;
export const DOUBLE_TAP_ZOOM = 2.5;

export function clampScale(s: number): number {
  'worklet';
  return Math.min(MAX_ZOOM, Math.max(1, s));
}

/** Keep the zoomed photo covering the viewer: no panning past its edges. */
export function clampTranslate(t: Pt, scale: number, width: number, height: number): Pt {
  'worklet';
  const maxX = Math.max(0, (width * scale - width) / 2);
  const maxY = Math.max(0, (height * scale - height) / 2);
  return { x: Math.min(maxX, Math.max(-maxX, t.x)), y: Math.min(maxY, Math.max(-maxY, t.y)) };
}

/**
 * Pinch around the fingers: the spot under the fingers when the pinch started stays
 * under them as they spread, and follows them if they move.
 */
export function pinchTranslate(start: Pt, startT: Pt, startScale: number, focal: Pt, scale: number): Pt {
  'worklet';
  return {
    x: focal.x - ((start.x - startT.x) / startScale) * scale,
    y: focal.y - ((start.y - startT.y) / startScale) * scale,
  };
}

/** Double tap: zoom in on the tapped spot, or back out if already zoomed. */
export function doubleTapTarget(tap: Pt, scale: number, width: number, height: number): { scale: number; t: Pt } {
  'worklet';
  if (scale > 1.1) return { scale: 1, t: { x: 0, y: 0 } };
  const s = DOUBLE_TAP_ZOOM;
  return { scale: s, t: clampTranslate({ x: tap.x * (1 - s), y: tap.y * (1 - s) }, s, width, height) };
}
