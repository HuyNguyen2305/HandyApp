import { createGestureEngine } from '../../../src/gestures/engine';
import { spreadRecognizer, twoFistZoomRecognizer } from '../../../src/gestures/spread';
import type { GestureEvent, Recognizer } from '../../../src/gestures/types';
import type { Landmark } from '../../../src/hands/types';
import { fist, hand, openPalm, pinch } from '../hands/synthetic';
import { frames, run } from './frames';

const base = (at: { x?: number; y?: number }) => hand({ thumb: 'curled', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } }, at);
// Two fingers with the tips `s` palm widths apart: the index finger leans away, the knuckles stay put so the palm keeps its size.
const spaced = (s: number, at: { x?: number; y?: number } = {}): Landmark[] => {
  const lm = base(at), shift = (0.33 - s) * 0.2;
  for (const i of [6, 7, 8]) lm[i] = { ...lm[i], x: lm[i].x + shift };
  return lm;
};
const product = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'zoom').reduce((a, e) => a * (e as { factor: number }).factor, 1);
const one = (r: Recognizer) => { const f = frames(); return { f, feed: (fr: Parameters<Recognizer['update']>[0]) => r.update(fr).events }; };

describe('two-finger spread zoom', () => {
  it('spreading the fingers from 0.5 to 1.0 palm widths zooms in about 2x, closing zooms out about 0.5x', () => {
    const a = one(spreadRecognizer());
    const inn = run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: spaced(0.5 + 0.5 * (t / 1000)) }], a.feed);
    expect(product(inn)).toBeGreaterThan(1.7);
    expect(product(inn)).toBeLessThan(2.3);
    const b = one(spreadRecognizer());
    const out = run(b.f, 0, 1000, (t) => [{ side: 'right', landmarks: spaced(1.0 - 0.5 * (t / 1000)) }], b.feed);
    expect(product(out)).toBeGreaterThan(0.4);
    expect(product(out)).toBeLessThan(0.6);
  });

  it('fingers held still make no events and the recognizer does not own the hand', () => {
    const r = spreadRecognizer(), { f } = one(r);
    r.update(f.at(0, [{ side: 'right', landmarks: spaced(0.6) }]));
    expect(r.update(f.at(33, [{ side: 'right', landmarks: spaced(0.6) }]))).toEqual({ events: [], owns: [] });
  });

  it('owns the hand while zooming, then lets go a moment after the fingers stop', () => {
    const r = spreadRecognizer(), { f } = one(r);
    r.update(f.at(0, [{ side: 'right', landmarks: spaced(0.5) }]));
    expect(r.update(f.at(33, [{ side: 'right', landmarks: spaced(0.7) }])).owns).toEqual(['right']);
    for (let t = 66; t < 800; t += 33) r.update(f.at(t, [{ side: 'right', landmarks: spaced(0.7) }])); // a big jump is caught up over a few frames
    expect(r.update(f.at(800, [{ side: 'right', landmarks: spaced(0.7) }])).owns).toEqual([]);
  });

  it('moving the two fingers up and down without changing the gap does not zoom', () => {
    const a = one(spreadRecognizer());
    const ev = run(a.f, 0, 800, (t) => [{ side: 'right', landmarks: spaced(0.6, { y: 0.4 + 0.3 * (t / 800) }) }], a.feed);
    expect(product(ev)).toBe(1);
  });

  it('finger wobble while scrolling is not a zoom, and the scroll still comes through', () => {
    const engine = createGestureEngine(), f = frames();
    const ev = run(f, 0, 1500, (t) => [{ side: 'right', landmarks: spaced(0.4 + 0.03 * Math.sin(t / 40), { y: 0.3 + 0.4 * (t / 1500) }) }], (fr) => engine.update(fr));
    expect(ev.filter((e) => e.type === 'zoom')).toEqual([]);
    expect(ev.filter((e) => e.type === 'scroll').length).toBeGreaterThan(3);
  });

  it('a first spread from almost touching fingers is one bounded step, not a jump to the maximum', () => {
    const a = one(spreadRecognizer());
    const lms = [spaced(0.02), spaced(0.02), spaced(0.4)];
    const ev = lms.flatMap((landmarks, i) => a.feed(a.f.at(i * 33, [{ side: 'right', landmarks }])));
    const zooms = ev.filter((e) => e.type === 'zoom') as { factor: number }[];
    expect(zooms).toHaveLength(1);
    expect(zooms[0].factor).toBeGreaterThan(1);
    expect(zooms[0].factor).toBeLessThanOrEqual(2);
  });

  it('a pinch, an open palm and a fist do not zoom', () => {
    for (const make of [() => pinch(0.3), () => openPalm(), () => fist()]) {
      const a = one(spreadRecognizer());
      expect(run(a.f, 0, 500, (t) => [{ side: 'right', landmarks: make().map((p) => ({ ...p, x: p.x + t / 20000 })) }], a.feed)).toEqual([]);
    }
  });
});

describe('two-fist zoom', () => {
  const fists = (gap: number) => [{ side: 'left' as const, landmarks: fist({ x: 0.5 - gap / 2, y: 0.7 }) }, { side: 'right' as const, landmarks: fist({ x: 0.5 + gap / 2, y: 0.7 }) }];

  it('two fists moving apart zoom in, together zoom out, and own both hands', () => {
    const r = twoFistZoomRecognizer(), a = one(r);
    const inn = run(a.f, 0, 1000, (t) => fists(0.3 + 0.3 * (t / 1000)), a.feed);
    expect(product(inn)).toBeGreaterThan(1.7);
    expect(product(inn)).toBeLessThan(2.3);
    expect(r.update(a.f.at(1100, fists(0.6))).owns.sort()).toEqual(['left', 'right']);
    const b = one(twoFistZoomRecognizer());
    const out = run(b.f, 0, 1000, (t) => fists(0.6 - 0.3 * (t / 1000)), b.feed);
    expect(product(out)).toBeGreaterThan(0.4);
    expect(product(out)).toBeLessThan(0.6);
  });

  it('after two fists zoom and one is let go, the other fist left still does not play or pause', () => {
    const engine = createGestureEngine(), f = frames();
    const feed = (fr: Parameters<typeof engine.update>[0]) => engine.update(fr);
    run(f, 0, 600, (t) => fists(0.3 + 0.1 * (t / 600)), feed);
    const left = () => [fists(0.4)[0]];
    const ev = run(f, 633, 4000, left, feed);
    expect(ev.filter((e) => e.type === 'playpause')).toEqual([]);
  });

  it('a fist and an open palm do not zoom', () => {
    const a = one(twoFistZoomRecognizer());
    const ev = run(a.f, 0, 600, (t) => [{ side: 'left', landmarks: fist({ x: 0.3 }) }, { side: 'right', landmarks: openPalm({ x: 0.6 + t / 5000 }) }], a.feed);
    expect(ev).toEqual([]);
  });

  it('when one hand disappears the zoom stops and the other hand is free', () => {
    const r = twoFistZoomRecognizer(), { f } = one(r);
    r.update(f.at(0, fists(0.3)));
    r.update(f.at(33, fists(0.4)));
    const out = r.update(f.at(66, [fists(0.4)[0]]));
    expect(out).toEqual({ events: [], owns: [] });
    expect(r.update(f.at(100, fists(0.9))).events).toEqual([]); // the gap it left open is not a zoom
  });
});
