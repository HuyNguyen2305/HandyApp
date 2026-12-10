import { gripRecognizer } from '../../../src/gestures/grip';
import type { GestureEvent } from '../../../src/gestures/types';
import { bloom, fist, pinch } from '../hands/synthetic';
import { frames, run } from './frames';

// The user, 2026-12-10: dragging is a three-finger grip (thumb, index and middle tips together) moved; a two-finger pinch no longer
// drags (thumb and index closing zoom out). Gripped (0) or open (1) at x.
const at = (open: number, x = 0.5) => () => [{ side: 'right' as const, landmarks: bloom(open, { x, y: 0.6 }) }];
const gone = () => [];
const types = (ev: GestureEvent[]) => ev.map((e) => e.type);
const setup = () => { const r = gripRecognizer(), f = frames(); return { r, f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };

describe('grip recognizer', () => {
  it('a grip that does not move does nothing, even held 3 s', () => {
    const { f, feed } = setup();
    const ev = [...run(f, 0, 200, at(0), feed), ...run(f, 233, 600, at(1), feed), ...run(f, 633, 4000, at(0), feed), ...run(f, 4033, 4500, at(1), feed)];
    expect(types(ev).filter((t) => t !== 'pointer' && t !== 'pointer-lost')).toEqual([]);
  });

  it('held and moved is a drag: start, moves, end on release', () => {
    const { f, feed } = setup();
    const move = run(f, 0, 600, (t) => at(0, 0.4 + Math.min(0.1, t / 3000))(), feed);
    const drags = move.filter((e) => e.type === 'drag') as Extract<GestureEvent, { type: 'drag' }>[];
    expect(drags[0].phase).toBe('start');
    expect(drags.some((d) => d.phase === 'move' && d.dx > 0.03)).toBe(true);
    const end = run(f, 633, 1500, at(1, 0.5), feed);
    expect(end.filter((e) => e.type === 'drag').map((e) => (e as { phase: string }).phase)).toEqual(['end']);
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

  it('keeps the pointer on the grip while gripping, and says pointer-lost when it ends', () => {
    const { f, feed } = setup();
    const down = run(f, 0, 100, at(0, 0.3), feed);
    expect(down.filter((e) => e.type === 'pointer').length).toBeGreaterThan(0);
    const end = run(f, 133, 1000, gone, feed);
    expect(types(end)).toContain('pointer-lost');
  });

  it('keeps grip positions inside 0..1 at the frame edge', () => {
    const { f, feed } = setup();
    const ev = run(f, 0, 1000, at(0, 1.3), feed).filter((e) => 'x' in e) as { x: number }[];
    expect(ev.length).toBeGreaterThan(0);
    expect(Math.max(...ev.map((e) => e.x))).toBeLessThanOrEqual(1);
  });

  it('keeps the two hands apart: one drags while the other only grips', () => {
    const { f, feed } = setup();
    const two = (t: number) => [
      { side: 'right' as const, landmarks: bloom(0, { x: 0.7 + Math.min(0.1, t / 3000), y: 0.6 }) },
      { side: 'left' as const, landmarks: bloom(t < 300 ? 0 : 1, { x: 0.2, y: 0.6 }) },
    ];
    const ev = run(f, 0, 1200, two, feed);
    expect(ev.some((e) => e.type === 'drag' && e.hand === 'right' && e.phase === 'start')).toBe(true);
    expect(ev.some((e) => e.type === 'drag' && e.hand === 'left')).toBe(false);
  });

  // A fist folds the fingertips into the palm; a grip holds them out past the knuckles to meet the thumb.
  it('a fist is not a grip, and neither is a two-finger pinch, held or moved', () => {
    for (const make of [(x: number) => fist({ x, y: 0.6 }), (x: number) => pinch(0, { x, y: 0.6 })]) {
      const { f, feed } = setup();
      expect(run(f, 0, 600, (t) => [{ side: 'right', landmarks: make(0.4 + Math.min(0.1, t / 3000)) }], feed)).toEqual([]);
    }
  });
});
