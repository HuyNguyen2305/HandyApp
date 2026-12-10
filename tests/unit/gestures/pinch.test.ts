import { pinchRecognizer } from '../../../src/gestures/pinch';
import type { GestureEvent } from '../../../src/gestures/types';
import { fist, pinch } from '../hands/synthetic';
import { frames, run } from './frames';

// Pinch closed (0) or open (1) at x; the thumb stays out so it counts as a pinch shape.
const at = (amount: number, x = 0.5) => () => [{ side: 'right' as const, landmarks: pinch(amount, { x, y: 0.6 }) }];
const gone = () => [];
const types = (ev: GestureEvent[]) => ev.map((e) => e.type);
const setup = () => { const r = pinchRecognizer(), f = frames(); return { r, f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };

describe('pinch recognizer', () => {
  // Changed 2026-12-10 ("real time, no delay"): the click no longer waits 0.35 s to see whether a second pinch follows.
  it('a single pinch chooses the moment it is released, once', () => {
    const { f, feed } = setup();
    run(f, 0, 300, at(0), feed);
    expect(types(run(f, 333, 333, at(1), feed))).toContain('choose');
    expect(types(run(f, 366, 1000, at(1), feed))).not.toContain('choose');
  });

  it('two pinches within 0.35 s make a choose and then an open, like a mouse double click', () => {
    const { f, feed } = setup();
    const all = [
      ...run(f, 0, 200, at(0), feed), ...run(f, 233, 333, at(1), feed),
      ...run(f, 366, 500, at(0), feed), ...run(f, 533, 1500, at(1), feed),
    ];
    expect(types(all).filter((t) => t === 'choose' || t === 'open')).toEqual(['choose', 'open']);
  });

  it('held still for 3 s makes one options, and the release then makes no choose', () => {
    const { f, feed } = setup();
    const held = run(f, 0, 3200, at(0), feed);
    expect(types(held).filter((t) => t === 'options')).toHaveLength(1);
    const after = run(f, 3233, 4200, at(1), feed);
    expect(types(after)).not.toContain('choose');
    expect(types(after)).not.toContain('open');
  });

  it('held and moved is a drag: start, moves, end on release, no choose', () => {
    const { f, feed } = setup();
    const move = run(f, 0, 600, (t) => at(0, 0.4 + Math.min(0.1, t / 3000))(), feed);
    const drags = move.filter((e) => e.type === 'drag') as Extract<GestureEvent, { type: 'drag' }>[];
    expect(drags[0].phase).toBe('start');
    expect(drags.some((d) => d.phase === 'move' && d.dx > 0.03)).toBe(true);
    const end = run(f, 633, 1500, at(1, 0.5), feed);
    expect(end.filter((e) => e.type === 'drag').map((e) => (e as { phase: string }).phase)).toEqual(['end']);
    expect(types([...move, ...end])).not.toContain('choose');
    expect(types([...move, ...end])).not.toContain('options');
  });

  it('moving after 2 s of holding still is still a drag', () => {
    const { f, feed } = setup();
    run(f, 0, 2000, at(0, 0.4), feed);
    const ev = run(f, 2033, 2500, (t) => at(0, 0.4 + (t - 2000) / 3000)(), feed);
    expect(ev.some((e) => e.type === 'drag' && e.phase === 'start')).toBe(true);
  });

  it('a 0.1 s gap in detection does not end a drag, a 0.3 s gap does', () => {
    const a = setup();
    run(a.f, 0, 500, (t) => at(0, 0.4 + t / 3000)(), a.feed);
    const short = [...run(a.f, 533, 600, gone, a.feed), ...run(a.f, 633, 900, at(0, 0.6), a.feed)];
    expect(short.filter((e) => e.type === 'drag' && e.phase === 'end')).toHaveLength(0);
    const b = setup();
    run(b.f, 0, 500, (t) => at(0, 0.4 + t / 3000)(), b.feed);
    const long = run(b.f, 533, 900, gone, b.feed);
    expect(long.filter((e) => e.type === 'drag' && e.phase === 'end')).toHaveLength(1);
  });

  it('a hand that vanishes after options fired makes no further choose, open or drag', () => {
    const { f, feed } = setup();
    run(f, 0, 3200, at(0), feed);
    const after = run(f, 3233, 5000, gone, feed);
    for (const t of ['choose', 'open', 'drag']) expect(types(after)).not.toContain(t);
  });

  it('keeps the pointer on the pinch point while pinching, and says pointer-lost when it ends', () => {
    const { f, feed } = setup();
    const down = run(f, 0, 100, at(0, 0.3), feed);
    expect(down.filter((e) => e.type === 'pointer').length).toBeGreaterThan(0);
    const end = run(f, 133, 1000, gone, feed);
    expect(types(end)).toContain('pointer-lost');
  });

  it('a second pinch far from the first is a new press: the first is chosen, no open', () => {
    const { f, feed } = setup();
    const ev = [
      ...run(f, 0, 200, at(0, 0.3), feed), ...run(f, 233, 300, at(1, 0.3), feed),
      ...run(f, 333, 600, at(0, 0.7), feed), ...run(f, 633, 1500, at(1, 0.7), feed),
    ];
    expect(types(ev)).not.toContain('open');
    const chosen = ev.filter((e) => e.type === 'choose') as { x: number }[];
    expect(chosen).toHaveLength(2);
    expect(chosen[0].x).toBeLessThan(0.45);
    expect(chosen[1].x).toBeGreaterThan(0.55);
  });

  it('keeps pinch positions inside 0..1 at the frame edge', () => {
    const { f, feed } = setup();
    const ev = run(f, 0, 1000, at(0, 1.3), feed).filter((e) => 'x' in e) as { x: number }[];
    expect(ev.length).toBeGreaterThan(0);
    expect(Math.max(...ev.map((e) => e.x))).toBeLessThanOrEqual(1);
  });

  it('keeps the two hands apart: one drags while the other chooses', () => {
    const { f, feed } = setup();
    const two = (t: number) => [
      { side: 'right' as const, landmarks: pinch(0, { x: 0.7 + Math.min(0.1, t / 3000), y: 0.6 }) },
      { side: 'left' as const, landmarks: pinch(t < 300 ? 0 : 1, { x: 0.2, y: 0.6 }) },
    ];
    const ev = run(f, 0, 1200, two, feed);
    expect(ev.filter((e) => e.type === 'choose')).toEqual([expect.objectContaining({ hand: 'left' })]);
    expect(ev.some((e) => e.type === 'drag' && e.hand === 'right' && e.phase === 'start')).toBe(true);
    expect(ev.some((e) => e.type === 'drag' && e.hand === 'left')).toBe(false);
  });

  it('a fist is not a pinch', () => {
    const { r, f } = setup();
    const out = r.update(f.at(0, [{ side: 'right', landmarks: fist() }]));
    expect(out).toEqual({ events: [], owns: [] });
  });
});
