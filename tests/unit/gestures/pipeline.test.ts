import { createDescriber } from '../../../src/hands/describe';
import { createHandModel } from '../../../src/hands/hand-model';
import { createGestureEngine } from '../../../src/gestures/engine';
import type { GestureEvent } from '../../../src/gestures/types';
import type { Landmark } from '../../../src/hands/types';
import { fist, openPalm, pinch, point } from '../hands/synthetic';

// The whole chain the app runs: MediaPipe-shaped hands -> hand model (mirror, smoothing) -> describer (finger debounce) -> engine.
// The recognizer tests skip the smoothing and the debounce; these do not, so timing problems between them fail here.
function chain(fps: number, pose: (t: number) => Landmark[], until: number): GestureEvent[] {
  const model = createHandModel(), describer = createDescriber(), engine = createGestureEngine(), out: GestureEvent[] = [];
  for (let t = 0; t <= until; t += 1000 / fps) {
    const raw = [{ label: 'Left' as const, score: 0.9, landmarks: pose(t).map((p) => ({ ...p, x: 1 - p.x })) }]; // unmirrored, as the camera sees it
    out.push(...engine.update(describer.describe(model.update(raw, t, 0), t)));
  }
  return out.filter((e) => e.type !== 'pointer' && e.type !== 'pointer-lost');
}
const types = (ev: GestureEvent[]) => ev.map((e) => e.type);

it.each([30, 20])('a normal swipe at %i frames per second is recognised through the whole chain', (fps) => {
  const ev = chain(fps, (t) => openPalm({ x: 0.3 + 0.4 * Math.min(1, Math.max(0, (t - 600) / 250)), y: 0.7 }), 1500);
  expect(ev).toEqual([{ type: 'swipe', hand: 'right', dir: 'right' }]);
});

// Found 2026-12-10: the thumb closing onto the finger moved the pinch point enough to count as a drag, so a tap never clicked.
it.each([30, 15])('a pinch tap at %i frames per second clicks once and is not a drag', (fps) => {
  const ev = chain(fps, (t) => (t < 1000 ? point() : t < 1200 ? pinch(0) : pinch(1)), 2500);
  expect(types(ev)).toEqual(['choose']);
});

// Found 2026-12-10: while an open hand closed, the fingers still read as open, the pinch recognizer took the hand and kept it,
// so the fist could not pan, pause or leave full screen, and its "drag" scrubbed the file.
it('closing an open hand into a fist is a fist: it leaves full screen and is never a drag', () => {
  const ev = chain(30, (t) => (t < 1000 ? openPalm() : fist()), 2000);
  expect(types(ev)).not.toContain('drag');
  expect(ev).toContainEqual({ type: 'fullscreen', on: false });
});

it('grabbing (an open hand closing and moving straight away) pans, is never a drag and does not leave full screen', () => {
  const ev = chain(30, (t) => (t < 1000 ? openPalm() : fist({ x: 0.5 + 0.2 * Math.min(1, Math.max(0, (t - 1100) / 400)) })), 2500);
  expect(types(ev)).not.toContain('drag');
  expect(types(ev)).not.toContain('fullscreen');
  expect(types(ev)).toContain('pan');
});
