import { createDescriber } from '../../../src/hands/describe';
import { createHandModel } from '../../../src/hands/hand-model';
import { createGestureEngine } from '../../../src/gestures/engine';
import type { GestureEvent } from '../../../src/gestures/types';
import { openPalm } from '../hands/synthetic';

// The whole chain the app runs: MediaPipe-shaped hands -> hand model (mirror, smoothing) -> describer -> engine.
// The recognizer tests skip the smoothing; this one does not, so a filter that eats gestures fails here.
function swipe(fps: number): GestureEvent[] {
  const model = createHandModel(), describer = createDescriber(), engine = createGestureEngine(), out: GestureEvent[] = [];
  for (let t = 0; t <= 1500; t += 1000 / fps) {
    const k = Math.min(1, Math.max(0, (t - 600) / 250)), x = 0.3 + 0.4 * k; // 0.4 of the frame in 0.25 s, to the user's right
    const raw = [{ label: 'Left' as const, score: 0.9, landmarks: openPalm({ x: 1 - x, y: 0.7 }) }]; // unmirrored, as the camera sees it
    out.push(...engine.update(describer.describe(model.update(raw, t, 0), t)));
  }
  return out.filter((e) => e.type === 'swipe');
}

it.each([30, 20])('a normal swipe at %i frames per second is recognised through the whole chain', (fps) => {
  expect(swipe(fps)).toEqual([{ type: 'swipe', hand: 'right', dir: 'right' }]);
});
