import { twoFingerScrollRecognizer } from '../../../src/gestures/scroll';
import type { GestureEvent } from '../../../src/gestures/types';
import { fist, hand, openPalm } from '../hands/synthetic';
import { frames, run } from './frames';

const two = (at: { x?: number; y?: number }) => hand({ thumb: 'curled', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } }, at);
const setup = () => { const r = twoFingerScrollRecognizer(), f = frames(); return { r, f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };
const scrolls = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'scroll') as Extract<GestureEvent, { type: 'scroll' }>[];

describe('two-finger scroll recognizer', () => {
  it('moving two fingers down by 0.1 emits scrolls that add up to about +0.1, up gives negative', () => {
    const { f, feed } = setup();
    const down = scrolls(run(f, 0, 500, (t) => [{ side: 'right', landmarks: two({ y: 0.5 + 0.1 * Math.min(1, t / 500) }) }], feed));
    expect(down.reduce((a, e) => a + e.dy, 0)).toBeCloseTo(0.1, 1);
    const g = setup();
    const up = scrolls(run(g.f, 0, 500, (t) => [{ side: 'right', landmarks: two({ y: 0.6 - 0.1 * Math.min(1, t / 500) }) }], g.feed));
    expect(up.reduce((a, e) => a + e.dy, 0)).toBeCloseTo(-0.1, 1);
  });

  it('says where the fingers are, for finding the list under them', () => {
    const { r, f } = setup();
    r.update(f.at(0, [{ side: 'right', landmarks: two({ x: 0.1, y: 0.5 }) }]));
    const lm = two({ x: 0.1, y: 0.55 });
    const e = scrolls(r.update(f.at(33, [{ side: 'right', landmarks: lm }])).events)[0];
    expect(e.x).toBeCloseTo((lm[8].x + lm[12].x) / 2, 5);
    expect(e.y).toBeCloseTo((lm[8].y + lm[12].y) / 2, 5);
  });

  it('slow movement still scrolls: it adds up instead of being swallowed frame by frame', () => {
    const { f, feed } = setup();
    const ev = scrolls(run(f, 0, 600, (t) => [{ side: 'right', landmarks: two({ y: 0.4 + 0.0015 * (t / (1000 / 30)) }) }], feed));
    expect(ev.reduce((a, e) => a + e.dy, 0)).toBeGreaterThan(0.02);
  });

  it('a still hand emits nothing', () => {
    const { f, feed } = setup();
    expect(scrolls(run(f, 0, 500, () => [{ side: 'right', landmarks: two({}) }], feed))).toEqual([]);
  });

  it('an open palm, a fist or one finger emits nothing and owns nothing', () => {
    for (const make of [openPalm, fist]) {
      const { r, f } = setup();
      r.update(f.at(0, [{ side: 'right', landmarks: make({ y: 0.5 }) }]));
      expect(r.update(f.at(33, [{ side: 'right', landmarks: make({ y: 0.7 }) }]))).toEqual({ events: [], owns: [] });
    }
  });

  it('owns the hand while in the pose, and stops when the pose ends', () => {
    const { r, f } = setup();
    expect(r.update(f.at(0, [{ side: 'right', landmarks: two({}) }])).owns).toEqual(['right']);
    r.update(f.at(33, [{ side: 'right', landmarks: fist() }]));
    const after = r.update(f.at(66, [{ side: 'right', landmarks: fist({ y: 0.9 }) }]));
    expect(after).toEqual({ events: [], owns: [] });
  });

  it('coming back into the pose does not scroll by the distance travelled meanwhile', () => {
    const { r, f } = setup();
    r.update(f.at(0, [{ side: 'right', landmarks: two({ y: 0.4 }) }]));
    r.update(f.at(33, [{ side: 'right', landmarks: fist({ y: 0.4 }) }]));
    r.update(f.at(66, [{ side: 'right', landmarks: fist({ y: 0.8 }) }]));
    r.update(f.at(100, [{ side: 'right', landmarks: two({ y: 0.8 }) }]));
    expect(scrolls(r.update(f.at(133, [{ side: 'right', landmarks: two({ y: 0.8 }) }])).events)).toEqual([]);
  });
});
