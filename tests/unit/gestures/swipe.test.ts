import { swipeRecognizer } from '../../../src/gestures/swipe';
import type { GestureEvent } from '../../../src/gestures/types';
import { fist, openPalm } from '../hands/synthetic';
import { frames, run } from './frames';

type Pose = typeof openPalm;
const setup = () => { const r = swipeRecognizer(), f = frames(); return { f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };
// A hand that waits at (x0, y0) until `from`, then moves by (dx, dy) over `ms`, then stays.
const stroke = (x0: number, y0: number, from: number, ms: number, dx: number, dy: number, pose: Pose = openPalm) => (t: number) => {
  const k = Math.min(1, Math.max(0, (t - from) / ms));
  return [{ side: 'right' as const, landmarks: pose({ x: x0 + dx * k, y: y0 + dy * k }) }];
};
const dirs = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'swipe').map((e) => (e as { dir: string }).dir);

describe('swipe recognizer', () => {
  it.each([
    ['right', 0.3, 0.7, 0, 0],
    ['left', 0.7, 0.3, 0, 0],
    ['up', 0.5, 0.5, 0.85, -0.4],
    ['down', 0.5, 0.5, 0.45, 0.4],
  ] as const)('a fast palm stroke %s gives one swipe', (dir, x0, x1, y0, dy) => {
    const { f, feed } = setup();
    const ev = run(f, 0, 1500, stroke(x0, y0 || 0.7, 600, 250, x1 - x0, dy), feed);
    expect(dirs(ev)).toEqual([dir]);
  });

  it('a slow move gives nothing', () => {
    const { f, feed } = setup();
    expect(dirs(run(f, 0, 3000, stroke(0.3, 0.7, 600, 1500, 0.4, 0), feed))).toEqual([]);
  });

  it('a fast fist gives nothing', () => {
    const { f, feed } = setup();
    expect(dirs(run(f, 0, 1500, stroke(0.3, 0.7, 600, 250, 0.4, 0, fist), feed))).toEqual([]);
  });

  it('a hand that enters the frame already moving fast gives nothing', () => {
    const { f, feed } = setup();
    expect(dirs(run(f, 0, 1500, stroke(0.3, 0.7, 0, 250, 0.4, 0), feed))).toEqual([]);
  });

  it('one long fast stroke is one swipe, not several', () => {
    const { f, feed } = setup();
    expect(dirs(run(f, 0, 1500, stroke(0.1, 0.7, 600, 500, 0.8, 0), feed))).toEqual(['right']);
  });

  it('the return stroke right after a swipe is ignored, but the same stroke later is a swipe', () => {
    const back = (start: number) => (t: number) => {
      const out = stroke(0.3, 0.7, 600, 250, 0.4, 0)(t); // there
      if (t < start) return out;
      return stroke(0.7, 0.7, start, 250, -0.4, 0)(t); // and back
    };
    const quick = setup();
    expect(dirs(run(quick.f, 0, 2500, back(1000), quick.feed))).toEqual(['right']);
    const slow = setup();
    expect(dirs(run(slow.f, 0, 3500, back(2000), slow.feed))).toEqual(['right', 'left']);
  });

  it('a one-frame detection drop mid-swipe does not lose the swipe', () => {
    const { f, feed } = setup();
    const hands = stroke(0.3, 0.7, 600, 250, 0.4, 0);
    const ev = run(f, 0, 1500, (t) => (t > 620 && t < 660 ? [] : hands(t)), feed);
    expect(dirs(ev)).toEqual(['right']);
  });
});
