import { fistRecognizer } from '../../../src/gestures/fist';
import type { GestureEvent } from '../../../src/gestures/types';
import { fist, openPalm, point } from '../hands/synthetic';
import { frames, run } from './frames';

const setup = () => { const r = fistRecognizer(), f = frames(); return { r, f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };
const pans = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'pan') as Extract<GestureEvent, { type: 'pan' }>[];
const sum = (ev: GestureEvent[]) => pans(ev).reduce((a, e) => ({ dx: a.dx + e.dx, dy: a.dy + e.dy }), { dx: 0, dy: 0 });

describe('fist recognizer: drag', () => {
  it('a fist moving right by 0.1 pans by about +0.1 in x, and down by 0.1 in y', () => {
    const a = setup();
    const right = sum(run(a.f, 0, 600, (t) => [{ side: 'right', landmarks: fist({ x: 0.3 + 0.1 * Math.min(1, t / 500), y: 0.6 }) }], a.feed));
    expect(right.dx).toBeGreaterThan(0.08);
    expect(right.dx).toBeLessThan(0.12);
    const b = setup();
    const down = sum(run(b.f, 0, 600, (t) => [{ side: 'right', landmarks: fist({ x: 0.5, y: 0.5 + 0.1 * Math.min(1, t / 500) }) }], b.feed));
    expect(down.dy).toBeGreaterThan(0.08);
    expect(Math.abs(down.dx)).toBeLessThan(0.005);
  });

  it('a still fist, or one that only trembles, does not pan', () => {
    const a = setup();
    const ev = run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: fist({ x: 0.5 + 0.002 * Math.sin(t / 50), y: 0.6 }) }], a.feed);
    expect(pans(ev)).toEqual([]);
  });

  it('slow movement still pans: it adds up instead of being lost to the deadband', () => {
    const a = setup();
    const ev = run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: fist({ x: 0.3 + 0.0015 * (t / (1000 / 30)), y: 0.6 }) }], a.feed);
    expect(sum(ev).dx).toBeGreaterThan(0.03);
  });

  it('owns a fist, and owns nothing for a palm or a pointing hand', () => {
    const { r, f } = setup();
    expect(r.update(f.at(0, [{ side: 'right', landmarks: fist() }])).owns).toEqual(['right']);
    for (const make of [openPalm, point]) expect(setup().r.update(frames().at(0, [{ side: 'right', landmarks: make() }]))).toEqual({ events: [], owns: [] });
  });

  it('the hand opening and closing elsewhere does not pan by the distance it travelled meanwhile', () => {
    const { r, f } = setup();
    r.update(f.at(0, [{ side: 'right', landmarks: fist({ x: 0.2 }) }]));
    r.update(f.at(33, [{ side: 'right', landmarks: openPalm({ x: 0.2 }) }]));
    r.update(f.at(66, [{ side: 'right', landmarks: openPalm({ x: 0.8 }) }]));
    r.update(f.at(100, [{ side: 'right', landmarks: fist({ x: 0.8 }) }]));
    expect(pans(r.update(f.at(133, [{ side: 'right', landmarks: fist({ x: 0.8 }) }])).events)).toEqual([]);
  });
});
