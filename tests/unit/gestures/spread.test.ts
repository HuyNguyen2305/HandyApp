import { createGestureEngine } from '../../../src/gestures/engine';
import { spreadRecognizer, twoFistZoomRecognizer } from '../../../src/gestures/spread';
import type { GestureEvent, Recognizer } from '../../../src/gestures/types';
import type { Landmark } from '../../../src/hands/types';
import { fist, hand, openPalm, pinch } from '../hands/synthetic';
import { frames, run } from './frames';

// The user, 2026-12-10: zoom is thumb and index moving apart and together, like on a phone; the V shape (index + middle) only scrolls.
// Thumb and index tips `s` palm lengths apart (wrist to middle knuckle is 1 unit in the synthetic hand); the rest of the hand stays put.
const spaced = (s: number, at: { x?: number; y?: number } = {}): Landmark[] => pinch(s / Math.hypot(1, 1.1), at);
const vShape = (gap: number): Landmark[] => {
  const lm = hand({ thumb: 'curled', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } });
  for (const i of [6, 7, 8]) lm[i] = { ...lm[i], x: lm[i].x + (0.33 - gap) * 0.2 };
  return lm;
};
const product = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'zoom').reduce((a, e) => a * (e as { factor: number }).factor, 1);
const one = (r: Recognizer) => { const f = frames(); return { f, feed: (fr: Parameters<Recognizer['update']>[0]) => r.update(fr).events }; };

describe('thumb and index zoom', () => {
  it('spreading thumb and index from 0.75 to 1.5 palm lengths zooms in about 2x, closing zooms out about 0.5x', () => {
    const a = one(spreadRecognizer());
    const inn = run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: spaced(0.75 + 0.75 * (t / 1000)) }], a.feed);
    expect(product(inn)).toBeGreaterThan(1.8);
    expect(product(inn)).toBeLessThan(2.2);
    const b = one(spreadRecognizer());
    const out = run(b.f, 0, 1000, (t) => [{ side: 'right', landmarks: spaced(1.5 - 0.75 * (t / 1000)) }], b.feed);
    expect(product(out)).toBeGreaterThan(0.45);
    expect(product(out)).toBeLessThan(0.55);
  });

  it('thumb and index held still make no events and the recognizer does not own the hand', () => {
    const r = spreadRecognizer(), { f } = one(r);
    r.update(f.at(0, [{ side: 'right', landmarks: spaced(1) }]));
    expect(r.update(f.at(33, [{ side: 'right', landmarks: spaced(1) }]))).toEqual({ events: [], owns: [] });
  });

  it('owns the hand while zooming, then lets go a moment after the fingers stop', () => {
    const r = spreadRecognizer(), { f } = one(r);
    let owns: string[] = [];
    for (let t = 0; t <= 200; t += 33) owns = r.update(f.at(t, [{ side: 'right', landmarks: spaced(0.8 + 0.4 * Math.min(1, t / 165)) }])).owns; // spread over 5 frames
    expect(owns).toEqual(['right']);
    for (let t = 66; t < 800; t += 33) r.update(f.at(t, [{ side: 'right', landmarks: spaced(1.2) }])); // a big jump is caught up over a few frames
    expect(r.update(f.at(800, [{ side: 'right', landmarks: spaced(1.2) }])).owns).toEqual([]);
  });

  it('moving the hand around without changing the thumb-index distance does not zoom (an L-shaped hand still points)', () => {
    const a = one(spreadRecognizer());
    const ev = run(a.f, 0, 800, (t) => [{ side: 'right', landmarks: spaced(1.2, { x: 0.3 + 0.3 * (t / 800), y: 0.4 + 0.3 * (t / 800) }) }], a.feed);
    expect(product(ev)).toBe(1);
  });

  it('turning the hand sideways (the palm looks narrower) does not zoom', () => {
    const a = one(spreadRecognizer());
    const turned = (k: number) => spaced(1.2).map((p, _, lm) => ({ ...p, x: lm[0].x + (p.x - lm[0].x) * k }));
    const ev = run(a.f, 0, 600, (t) => [{ side: 'right', landmarks: turned(1 - 0.3 * Math.min(1, t / 300)) }], a.feed);
    expect(product(ev)).toBe(1);
  });

  it('the V shape (index and middle) only scrolls: spreading it does not zoom, and wobble does not stop the scroll', () => {
    const a = one(spreadRecognizer());
    expect(run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: vShape(0.4 + 0.5 * (t / 1000)) }], a.feed)).toEqual([]);
    const engine = createGestureEngine(), f = frames();
    const ev = run(f, 0, 1500, (t) => [{ side: 'right', landmarks: vShape(0.4 + 0.03 * Math.sin(t / 40)).map((p) => ({ ...p, y: p.y - 0.3 + 0.4 * (t / 1500) })) }], (fr) => engine.update(fr));
    expect(ev.filter((e) => e.type === 'zoom')).toEqual([]);
    expect(ev.filter((e) => e.type === 'scroll').length).toBeGreaterThan(3);
  });

  it('thumb and index touching (a pinch) is not a zoom, and closing to a touch lets go of the hand at once, for the drag', () => {
    const r = spreadRecognizer(), { f } = one(r);
    let last = { events: [] as GestureEvent[], owns: [] as string[] };
    for (let t = 0; t <= 400; t += 33) last = r.update(f.at(t, [{ side: 'right', landmarks: spaced(1.4 - 1.3 * Math.min(1, t / 300)) }]));
    expect(last.owns).toEqual([]);
    const a = one(spreadRecognizer());
    expect(run(a.f, 0, 500, () => [{ side: 'right', landmarks: pinch(0.1) }], a.feed)).toEqual([]);
  });

  it('an open palm and a fist do not zoom', () => {
    for (const make of [() => openPalm(), () => fist()]) {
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
