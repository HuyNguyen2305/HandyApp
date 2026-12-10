import { createHandModel, reachToMinSize } from '../../../src/hands/hand-model';
import type { RawHand } from '../../../src/hands/types';
import { openPalm } from './synthetic';

const raw = (label: 'Left' | 'Right', x = 0.5, scale = 0.2, gesture = { name: 'Open_Palm', score: 0.9 }): RawHand =>
  ({ label, score: 0.9, landmarks: openPalm({ x, scale }), world: openPalm({ x: 0, y: 0, scale: 0.09 }), gesture });

describe('hand model', () => {
  it("each hand keeps its own model label and world landmarks when two hands are sorted by position", () => {
    const world = openPalm({ x: 0, y: 0, scale: 0.05 });
    const camLeft = { ...raw('Left', 0.2, 0.2, { name: 'Victory', score: 0.8 }), world }; // the user's right hand in the mirrored view
    const hands = createHandModel().update([camLeft, raw('Left', 0.8, 0.2, { name: 'Closed_Fist', score: 0.7 })], 0, 0);
    const right = hands.find((h) => h.side === 'right')!, left = hands.find((h) => h.side === 'left')!;
    expect(right.gesture).toEqual({ name: 'Victory', score: 0.8 });
    expect(right.world).toEqual(world);
    expect(left.gesture).toEqual({ name: 'Closed_Fist', score: 0.7 });
  });
  it("MediaPipe's Left is the user's right hand in the mirrored view, and Right is the left", () => {
    expect(createHandModel().update([raw('Left')], 0, 0)[0].side).toBe('right');
    expect(createHandModel().update([raw('Right')], 0, 0)[0].side).toBe('left');
  });
  it('with two hands the sides come from position, even when MediaPipe labels both the same', () => {
    // raw x is the camera image; the mirrored view flips it, so the hand at raw x 0.8 is on the user's left
    const hands = createHandModel().update([raw('Left', 0.2), raw('Left', 0.8)], 0, 0);
    expect(hands.map((h) => h.side).sort()).toEqual(['left', 'right']);
    expect(hands.find((h) => h.side === 'left')!.landmarks[0].x).toBeLessThan(hands.find((h) => h.side === 'right')!.landmarks[0].x);
  });
  it('landmarks are returned in the mirrored view (x flipped)', () => {
    const h = createHandModel().update([raw('Left', 0.8)], 0, 0)[0];
    expect(h.landmarks[0].x).toBeCloseTo(0.2, 2);
  });
  it('ignores a hand smaller than minSize and keeps it with a lower minSize', () => {
    const small = raw('Left', 0.5, 0.05);
    expect(createHandModel().update([small], 0, 0.08)).toHaveLength(0);
    expect(createHandModel().update([small], 0, 0.04)).toHaveLength(1);
  });
  it('reports size as the palm width', () => {
    expect(createHandModel().update([raw('Left', 0.5, 0.2)], 0, 0)[0].size).toBeCloseTo(0.2, 2);
  });
  it('reachToMinSize maps 0 to 0.25 and 1 to 0.02 and clamps outside 0..1', () => {
    expect(reachToMinSize(0)).toBeCloseTo(0.25);
    expect(reachToMinSize(1)).toBeCloseTo(0.02);
    expect(reachToMinSize(-3)).toBeCloseTo(0.25);
    expect(reachToMinSize(7)).toBeCloseTo(0.02);
  });
  // Measured 2026-12-10: the first filter lagged a moving hand by ~130 ms and cut a real swipe below the swipe speed.
  it('keeps up with a moving hand: at 1 frame width per second it trails by less than 40 ms', () => {
    const m = createHandModel();
    let lag = 0;
    for (let i = 0; i <= 15; i++) {
      const truth = 0.2 + i / 30; // 1 frame width per second at 30 fps
      const x = m.update([raw('Left', 1 - truth)], i * 1000 / 30, 0)[0].landmarks[0].x; // the camera sees 1 - truth; the model mirrors it back to truth
      lag = (truth - x) * 1000; // frame widths behind at 1 fw/s = seconds behind
    }
    expect(lag).toBeLessThan(40);
  });
  it('a hand that moves fast and stops is shown there within 3 frames', () => {
    const m = createHandModel();
    let t = 0;
    for (let i = 0; i < 10; i++, t += 1000 / 30) m.update([raw('Left', 0.3)], t, 0);
    for (const x of [0.43, 0.57, 0.7]) { m.update([raw('Left', x)], t, 0); t += 1000 / 30; } // 0.4 in 0.1 s
    let shown = 0;
    for (let i = 0; i < 3; i++, t += 1000 / 30) shown = 1 - m.update([raw('Left', 0.7)], t, 0)[0].landmarks[0].x;
    expect(shown).toBeGreaterThan(0.3 + 0.9 * 0.4);
  });
  it('a still but trembling hand is steadied: the tremble comes out at most half as large', () => {
    const m = createHandModel(), ins: number[] = [], outs: number[] = [];
    for (let i = 0; i < 120; i++) {
      const x = 0.5 + 0.004 * Math.sin(i * 2.3) * Math.cos(i * 1.7); // MediaPipe-sized jitter, a few pixels
      const y = 1 - m.update([raw('Left', x)], i * 1000 / 30, 0)[0].landmarks[0].x;
      if (i >= 30) { ins.push(x); outs.push(y); }
    }
    const spread = (v: number[]) => { const mean = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length); };
    expect(spread(outs)).toBeLessThan(spread(ins) / 2);
  });
  it('steady input stays within 0.001 of the input', () => {
    const m = createHandModel();
    let x = 0;
    for (let i = 0; i < 30; i++) x = m.update([raw('Left', 0.3)], i * 33, 0)[0].landmarks[0].x;
    expect(Math.abs(x - 0.7)).toBeLessThan(0.001); // mirrored
  });
  it('a hand that disappears for a frame and returns is not smoothed from its old position', () => {
    const m = createHandModel();
    for (let i = 0; i < 5; i++) m.update([raw('Left', 0.2)], i * 33, 0);
    m.update([], 5 * 33, 0);
    expect(m.update([raw('Left', 0.7)], 6 * 33, 0)[0].landmarks[0].x).toBeCloseTo(0.3, 3);
  });
  it('a single hand keeps its side when MediaPipe flips its label for one frame', () => {
    const m = createHandModel();
    for (let i = 0; i < 5; i++) m.update([raw('Right', 0.3)], i * 33, 0);
    expect(m.update([raw('Left', 0.3)], 5 * 33, 0)[0].side).toBe('left');
  });
  it('a single hand far from the previous one takes its side from the label', () => {
    const m = createHandModel();
    for (let i = 0; i < 5; i++) m.update([raw('Right', 0.3)], i * 33, 0);
    expect(m.update([raw('Left', 0.8)], 5 * 33, 0)[0].side).toBe('right');
  });
});
