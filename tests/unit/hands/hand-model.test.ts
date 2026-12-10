import { createHandModel, reachToMinSize } from '../../../src/hands/hand-model';
import type { RawHand } from '../../../src/hands/types';
import { openPalm } from './synthetic';

const raw = (label: 'Left' | 'Right', x = 0.5, scale = 0.2): RawHand => ({ label, score: 0.9, landmarks: openPalm({ x, scale }) });

describe('hand model', () => {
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
  it('smoothing: a one-frame jump of 0.3 in x moves the output by less than 0.15', () => {
    const m = createHandModel();
    for (let i = 0; i < 5; i++) m.update([raw('Left', 0.3)], i * 33, 0);
    const before = m.update([raw('Left', 0.3)], 5 * 33, 0)[0].landmarks[0].x;
    const after = m.update([raw('Left', 0.6)], 6 * 33, 0)[0].landmarks[0].x;
    expect(Math.abs(after - before)).toBeLessThan(0.15);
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
