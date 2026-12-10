import { createGestureEngine } from '../../../src/gestures/engine';
import { spreadRecognizer, twoFistZoomRecognizer } from '../../../src/gestures/spread';
import type { GestureEvent, Recognizer } from '../../../src/gestures/types';
import type { Landmark } from '../../../src/hands/types';
import { bloom, fist, hand, openPalm, pinch } from '../hands/synthetic';
import { frames, run } from './frames';

// The user, 2026-12-10: three fingers (thumb, index, middle) opening zoom in, thumb and index closing zoom out; the other way does nothing,
// so a hand relaxing its three fingers, or opening its thumb, does not zoom. The V shape (index + middle) only scrolls.
const vShape = (gap: number): Landmark[] => {
  const lm = hand({ thumb: 'curled', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } });
  for (const i of [6, 7, 8]) lm[i] = { ...lm[i], x: lm[i].x + (0.33 - gap) * 0.2 };
  return lm;
};
const product = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'zoom').reduce((a, e) => a * (e as { factor: number }).factor, 1);
const one = (r: Recognizer) => { const f = frames(); return { f, feed: (fr: Parameters<Recognizer['update']>[0]) => r.update(fr).events }; };
const zoomOf = (pose: (k: number) => Landmark[], k: (t: number) => number, until = 1000) => { const a = one(spreadRecognizer()); return product(run(a.f, 0, until, (t) => [{ side: 'right', landmarks: pose(k(t)) }], a.feed)); };
// A back-and-forth: a to b, back to a, to b again, each leg 300 ms with 200 ms pauses.
const strokes = (a: number, b: number) => (t: number) => { const leg = (u: number, x: number, y: number) => x + (y - x) * Math.min(1, Math.max(0, u / 300)); return t < 500 ? leg(t, a, b) : t < 1000 ? leg(t - 500, b, a) : leg(t - 1000, a, b); };

describe('three fingers opening zoom in', () => {
  it('opening thumb, index and middle from touching to a "3" zooms in 2-4x; closing them does nothing', () => {
    const inn = zoomOf(bloom, (t) => Math.min(1, t / 700));
    expect(inn).toBeGreaterThan(2);
    expect(inn).toBeLessThan(4);
    expect(zoomOf(bloom, (t) => 1 - Math.min(1, t / 700))).toBe(1);
  });

  it('open, close, open again is two zooms in: the closing quietly resets where the next one starts', () => {
    const one = zoomOf(bloom, (t) => Math.min(1, t / 300) * 0.8 + 0.2, 600);
    const two = zoomOf(bloom, strokes(0.2, 1), 1600);
    expect(one).toBeGreaterThan(1.5);
    expect(two).toBeGreaterThan(one * one * 0.8);
  });

  it('the fingers held still make no events and the recognizer does not own the hand', () => {
    const r = spreadRecognizer(), { f } = one(r);
    r.update(f.at(0, [{ side: 'right', landmarks: bloom(0.6) }]));
    expect(r.update(f.at(33, [{ side: 'right', landmarks: bloom(0.6) }]))).toEqual({ events: [], owns: [] });
  });

  it('owns the hand while zooming, then lets go a moment after the fingers stop', () => {
    const r = spreadRecognizer(), { f } = one(r);
    let owns: string[] = [];
    for (let t = 0; t <= 200; t += 33) owns = r.update(f.at(t, [{ side: 'right', landmarks: bloom(0.3 + 0.5 * Math.min(1, t / 165)) }])).owns;
    expect(owns).toEqual(['right']);
    for (let t = 233; t < 800; t += 33) r.update(f.at(t, [{ side: 'right', landmarks: bloom(0.8) }]));
    expect(r.update(f.at(800, [{ side: 'right', landmarks: bloom(0.8) }])).owns).toEqual([]);
  });

  it('moving the hand around, or turning it sideways, without changing the fingers does not zoom', () => {
    const a = one(spreadRecognizer());
    expect(product(run(a.f, 0, 800, (t) => [{ side: 'right', landmarks: bloom(0.7, { x: 0.3 + 0.3 * (t / 800), y: 0.4 + 0.3 * (t / 800) }) }], a.feed))).toBe(1);
    const b = one(spreadRecognizer());
    const turned = (k: number) => bloom(0.7).map((p, _, lm) => ({ ...p, x: lm[0].x + (p.x - lm[0].x) * k }));
    expect(product(run(b.f, 0, 600, (t) => [{ side: 'right', landmarks: turned(1 - 0.3 * Math.min(1, t / 300)) }], b.feed))).toBe(1);
  });

  it('the V shape (index and middle) only scrolls: spreading it does not zoom, and wobble does not stop the scroll', () => {
    const a = one(spreadRecognizer());
    expect(run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: vShape(0.4 + 0.5 * (t / 1000)) }], a.feed)).toEqual([]);
    const engine = createGestureEngine(), f = frames();
    const ev = run(f, 0, 1500, (t) => [{ side: 'right', landmarks: vShape(0.4 + 0.03 * Math.sin(t / 40)).map((p) => ({ ...p, y: p.y - 0.3 + 0.4 * (t / 1500) })) }], (fr) => engine.update(fr));
    expect(ev.filter((e) => e.type === 'zoom')).toEqual([]);
    expect(ev.filter((e) => e.type === 'scroll').length).toBeGreaterThan(3);
  });

  it('an open palm and a fist do not zoom', () => {
    for (const make of [() => openPalm(), () => fist()]) {
      const a = one(spreadRecognizer());
      expect(run(a.f, 0, 500, (t) => [{ side: 'right', landmarks: make().map((p) => ({ ...p, x: p.x + t / 20000 })) }], a.feed)).toEqual([]);
    }
  });
});

describe('thumb and index closing zoom out', () => {
  it('closing thumb and index from wide apart to touching zooms out to 0.25-0.5x; opening them does nothing', () => {
    const out = zoomOf(pinch, (t) => 1 - Math.min(1, t / 700));
    expect(out).toBeGreaterThan(0.25);
    expect(out).toBeLessThan(0.5);
    expect(zoomOf(pinch, (t) => Math.min(1, t / 700))).toBe(1);
  });

  it('close, open, close again is two zooms out', () => {
    const one = zoomOf(pinch, (t) => 1 - Math.min(1, t / 300), 600);
    const two = zoomOf(pinch, strokes(1, 0), 1600);
    expect(one).toBeLessThan(0.6);
    expect(two).toBeLessThan(one * one * 1.25);
  });

  it('a three-finger "3" curling its middle into thumb + index, and back, does not zoom', () => {
    const l = (k: number) => { const three = bloom(0.8), two = pinch(0.8); return three.map((p, i) => (i >= 9 && i <= 12 ? { ...p, x: p.x + (two[i].x - p.x) * k, y: p.y + (two[i].y - p.y) * k } : p)); };
    expect(zoomOf(l, (t) => (t < 500 ? Math.min(1, t / 150) : 1 - Math.min(1, (t - 500) / 150)), 1000)).toBe(1);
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
