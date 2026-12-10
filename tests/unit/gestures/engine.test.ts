import { createGestureEngine } from '../../../src/gestures/engine';
import type { GestureEvent } from '../../../src/gestures/types';
import { frame, lerp, play, type Pose } from './frames';

const engine = () => createGestureEngine();
const only = (ev: GestureEvent[], type: GestureEvent['type']) => ev.filter((e) => e.type === type);
const product = (ev: GestureEvent[]) => ev.reduce((p, e) => (e.type === 'zoom' ? p * e.factor : p), 1);
const sum = (ev: GestureEvent[], k: 'dx' | 'dy') => ev.reduce((s, e) => (e.type === 'drag' ? s + e[k] : s), 0);
// Holds a shape still until `at` ms, then moves the wrist by (dx, dy) over 200 ms, then holds it there.
const moved = (shape: Pose['shape'], dx: number, dy: number, at = 400) => (ms: number): Pose[] =>
  [{ shape, x: lerp(ms, at, at + 200, 0.5, 0.5 + dx), y: lerp(ms, at, at + 200, 0.5, 0.5 + dy) }];

describe('moving gestures: lock, then move once', () => {
  it('point moved right is the next page; left the previous', () => {
    expect(play(engine(), moved('point', 0.1, 0), 1000)).toEqual([{ type: 'page', dir: 1 }]);
    expect(play(engine(), moved('point', -0.1, 0), 1000)).toEqual([{ type: 'page', dir: -1 }]);
  });
  it('point moved up turns full screen on; down turns it off', () => {
    expect(play(engine(), moved('point', 0, -0.1), 1000)).toEqual([{ type: 'fullscreen', on: true }]);
    expect(play(engine(), moved('point', 0, 0.1), 1000)).toEqual([{ type: 'fullscreen', on: false }]);
  });
  it('the two-finger point moved left / right changes the file; up / down does nothing', () => {
    expect(play(engine(), moved('twoPoint', -0.1, 0), 1000)).toEqual([{ type: 'file', dir: -1 }]);
    expect(play(engine(), moved('twoPoint', 0.1, 0), 1000)).toEqual([{ type: 'file', dir: 1 }]);
    expect(play(engine(), moved('twoPoint', 0, -0.1), 1000)).toEqual([]);
    expect(play(engine(), moved('twoPoint', 0, 0.1), 1000)).toEqual([]);
  });
  it('V moved up / down opens / closes the file bar; left / right does nothing', () => {
    expect(play(engine(), moved('v', 0, -0.1), 1000)).toEqual([{ type: 'sidebar', open: true }]);
    expect(play(engine(), moved('v', 0, 0.1), 1000)).toEqual([{ type: 'sidebar', open: false }]);
    expect(play(engine(), moved('v', -0.1, 0), 1000)).toEqual([]);
    expect(play(engine(), moved('v', 0.1, 0), 1000)).toEqual([]);
  });
  it('a shape held less than 0.3 s before the move does nothing: the move happened before the lock', () => {
    expect(play(engine(), moved('point', 0.1, 0, 100), 1000)).toEqual([]);
  });
  it('a move too short (0.06) or too diagonal does nothing', () => {
    expect(play(engine(), moved('point', 0.06, 0), 1000)).toEqual([]);
    expect(play(engine(), moved('point', 0.08, 0.08), 1000)).toEqual([]);
  });
  it('the hand drifting back after a move, still pointing, is not the other way', () => {
    const ev = play(engine(), (ms) => [{ shape: 'point', x: ms < 700 ? lerp(ms, 400, 600, 0.5, 0.6) : lerp(ms, 700, 900, 0.6, 0.4) }], 1300);
    expect(ev).toEqual([{ type: 'page', dir: 1 }]);
  });
  it('a label lost for 0.2 s in the middle of the move (blur) still fires', () => {
    const ev = play(engine(), (ms) => [{ shape: ms > 450 && ms < 650 ? 'none' : 'point', x: lerp(ms, 400, 700, 0.5, 0.6) }], 1000);
    expect(ev).toEqual([{ type: 'page', dir: 1 }]);
  });
});

describe('rest between gestures', () => {
  // Points and moves right, then does `between` for 400 ms, then points and moves right again.
  const twice = (between: Pose[] | null) => (ms: number): Pose[] => {
    if (ms < 1000) return moved('point', 0.1, 0)(ms);
    if (ms < 1400) return between ?? [];
    return [{ shape: 'point', x: lerp(ms, 1800, 2000, 0.5, 0.6) }];
  };
  it('an open palm for 0.3 s re-arms the hand: the second move fires too', () => {
    expect(only(play(engine(), twice([{ shape: 'palm' }]), 2400), 'page')).toHaveLength(2);
  });
  it('the hand out of view for 0.3 s re-arms it', () => {
    expect(only(play(engine(), twice(null), 2400), 'page')).toHaveLength(2);
  });
  it('no shape in between (a hand changing shape) is not rest', () => {
    expect(only(play(engine(), twice([{ shape: 'none' }]), 2400), 'page')).toHaveLength(1);
  });
  it('a held gesture also needs rest before the next one', () => {
    const ev = play(engine(), (ms) => (ms < 1000 ? [{ shape: 'pinch' }] : [{ shape: 'point', x: lerp(ms, 1400, 1600, 0.5, 0.6) }]), 2000);
    expect(only(ev, 'page')).toEqual([]);
  });
  it('each hand has its own rest: the left hand can act while the right is spent', () => {
    const ev = play(engine(), (ms) => [
      { side: 'right', shape: 'point', x: lerp(ms, 400, 600, 0.7, 0.8) },
      { side: 'left', shape: ms < 1000 ? 'palm' : 'twoPoint', x: lerp(ms, 1400, 1600, 0.3, 0.2) },
    ], 2000);
    expect(ev).toEqual([{ type: 'page', dir: 1 }, { type: 'file', dir: -1 }]);
  });
});

describe('held gestures', () => {
  it('a pinch held zooms out at 1.25x a second, the same at 20 and 30 frames a second', () => {
    for (const fps of [20, 30]) {
      const ev = play(engine(), () => [{ shape: 'pinch' }], 1300, fps); // runs from the lock at 0.3 s: 1 s
      expect(Math.abs(product(ev) - 1 / 1.25)).toBeLessThan(0.025);
      expect(ev.every((e) => e.type === 'zoom' && e.factor < 1)).toBe(true);
    }
  });
  it('three fingers held zoom in at 1.25x a second', () => {
    expect(Math.abs(product(play(engine(), () => [{ shape: 'three' }], 1300)) - 1.25)).toBeLessThan(0.03);
  });
  it('the zoom stops on the frame the shape changes', () => {
    const ev: GestureEvent[] = [], e = engine();
    for (let ms = 0; ms <= 1500; ms += 1000 / 30) {
      const out = e.update(frame(ms, [{ shape: ms < 1000 ? 'pinch' : 'fist' }]));
      if (ms >= 1000) ev.push(...out);
    }
    expect(only(ev, 'zoom')).toEqual([]);
  });
  it('letting go of a pinch through frames with no shape stops the zoom at once: the blur grace is for moving hands', () => {
    const ev: GestureEvent[] = [], e = engine();
    for (let ms = 0; ms <= 1500; ms += 1000 / 30) {
      const out = e.update(frame(ms, [{ shape: ms < 1000 ? 'pinch' : ms < 1250 ? 'none' : 'palm' }]));
      if (ms >= 1000) ev.push(...out);
    }
    expect(only(ev, 'zoom')).toEqual([]);
  });
  it('thumbs up held: volume up at the lock, then every 0.5 s; thumbs down: volume down', () => {
    expect(play(engine(), () => [{ shape: 'thumbUp' }], 1350)).toEqual(Array(3).fill({ type: 'volume', delta: 0.05 }));
    expect(play(engine(), () => [{ shape: 'thumbDown' }], 400)).toEqual([{ type: 'volume', delta: -0.05 }]);
  });
  it('an L is one play / pause, however long it is held', () => {
    expect(play(engine(), () => [{ shape: 'l' }], 2000)).toEqual([{ type: 'playpause' }]);
  });
});

describe('drag and two-hand zoom', () => {
  it('a fist drags: the file follows the hand by the distance it moved', () => {
    const ev = play(engine(), (ms) => [{ shape: 'fist', x: lerp(ms, 400, 700, 0.5, 0.6), y: lerp(ms, 400, 700, 0.5, 0.45) }], 1000);
    expect(ev.length).toBeGreaterThan(0);
    expect(ev.every((e) => e.type === 'drag')).toBe(true);
    expect(sum(ev, 'dx')).toBeCloseTo(0.1, 3);
    expect(sum(ev, 'dy')).toBeCloseTo(-0.05, 3);
  });
  it('a still, trembling fist does not drag', () => {
    expect(play(engine(), (ms) => [{ shape: 'fist', x: 0.5 + 0.003 * Math.sin(ms) }], 1000)).toEqual([]);
  });
  it('two open palms moving apart zoom in by the ratio of the distances; together zoom out; still, nothing', () => {
    const pair = (from: number, to: number) => (ms: number): Pose[] => {
      const half = lerp(ms, 400, 700, from, to) / 2;
      return [{ side: 'left', shape: 'palm', x: 0.5 - half }, { side: 'right', shape: 'palm', x: 0.5 + half }];
    };
    expect(product(play(engine(), pair(0.2, 0.4), 1000))).toBeCloseTo(2, 1);
    expect(product(play(engine(), pair(0.4, 0.2), 1000))).toBeCloseTo(0.5, 1);
    expect(play(engine(), pair(0.3, 0.3), 1000)).toEqual([]);
  });
});

describe('status for the overlay', () => {
  it('a shape is seen, then locked, then spent once it has fired; an open palm shows locked', () => {
    const e = engine(), phases: Record<number, unknown> = {};
    const script = (ms: number): Pose[] => (ms < 1000 ? moved('point', 0.1, 0)(ms) : [{ shape: 'palm' }]);
    for (let i = 0; i <= 42; i++) {
      e.update(frame((i * 1000) / 30, script((i * 1000) / 30)));
      if ([3, 12, 27].includes(i)) phases[i] = e.status()[0]?.phase; // 100, 400, 900 ms
    }
    expect(Object.values(phases)).toEqual(['seen', 'locked', 'spent']);
    expect(e.status()).toEqual([{ hand: 'right', shape: 'palm', phase: 'locked' }]); // 1400 ms
  });
  it('no hand, no status', () => {
    const e = engine();
    e.update(frame(0, []));
    expect(e.status()).toEqual([]);
  });
});
