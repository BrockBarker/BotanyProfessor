import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clampScale, clampTranslate, doubleTapTarget, MAX_ZOOM, pinchTranslate } from '../src/lib/zoom';

test('zoom stays between 1x and the max', () => {
  assert.equal(clampScale(0.3), 1);
  assert.equal(clampScale(3), 3);
  assert.equal(clampScale(50), MAX_ZOOM);
});

test('panning stops at the photo edges', () => {
  assert.deepEqual(clampTranslate({ x: 500, y: -500 }, 2, 400, 800), { x: 200, y: -400 });
  assert.deepEqual(clampTranslate({ x: 30, y: 10 }, 1, 400, 800), { x: 0, y: 0 });
});

test('pinch keeps the spot under the fingers in place', () => {
  const focal = { x: 100, y: -50 };
  const t = pinchTranslate(focal, { x: 0, y: 0 }, 1, focal, 2);
  // The content point under the fingers (100, -50) maps back to the same screen point.
  assert.deepEqual({ x: 100 * 2 + t.x, y: -50 * 2 + t.y }, focal);
});

test('double tap zooms in on the tapped spot, and out again', () => {
  const zin = doubleTapTarget({ x: 50, y: 20 }, 1, 400, 800);
  assert.equal(zin.scale, 2.5);
  assert.deepEqual(zin.t, { x: -75, y: -30 });
  assert.deepEqual(doubleTapTarget({ x: 50, y: 20 }, 2.5, 400, 800), { scale: 1, t: { x: 0, y: 0 } });
});
