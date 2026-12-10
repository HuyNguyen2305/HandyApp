import { createDescriber } from '../../../src/hands/describe';
import type { Hand, Landmark } from '../../../src/hands/types';
import { fist, openPalm, pinch, point } from './synthetic';

const hand = (landmarks: Landmark[], side: 'left' | 'right' = 'right'): Hand => ({
  side, score: 0.9, world: [], gesture: { name: 'None', score: 0 }, landmarks, size: Math.hypot(landmarks[5].x - landmarks[17].x, landmarks[5].y - landmarks[17].y),
});
const one = (lm: Landmark[], side: 'left' | 'right' = 'right') => createDescriber().describe([hand(lm, side)], 0).hands[0];

describe('describer', () => {
  it('open palm: all five fingers extended', () => {
    expect(Object.values(one(openPalm()).fingers)).toEqual(Array(5).fill('extended'));
  });
  it('fist: all five curled', () => {
    expect(Object.values(one(fist()).fingers)).toEqual(Array(5).fill('curled'));
  });
  it('point: only the index finger is extended', () => {
    expect(one(point()).fingers).toEqual({ thumb: 'curled', index: 'extended', middle: 'curled', ring: 'curled', pinky: 'curled' });
  });
  it('pinch goes from near 1 (open) to under 0.2 (touching)', () => {
    expect(one(pinch(1)).pinch).toBeGreaterThan(0.9);
    const half = one(pinch(0.5)).pinch;
    expect(half).toBeGreaterThan(0.3);
    expect(half).toBeLessThan(0.7);
    expect(one(pinch(0)).pinch).toBeLessThan(0.2);
  });
  it('velocity.x is positive when the hand moves right and negative when it moves left', () => {
    const right = createDescriber(), left = createDescriber();
    let r = 0, l = 0;
    for (let i = 0; i < 3; i++) {
      r = right.describe([hand(openPalm({ x: 0.3 + i * 0.01 }))], i * 33).hands[0].velocity.x;
      l = left.describe([hand(openPalm({ x: 0.6 - i * 0.01 }))], i * 33).hands[0].velocity.x;
    }
    expect(r).toBeGreaterThan(0.1);
    expect(l).toBeLessThan(-0.1);
  });
  it('twoHandDistance grows when two hands move apart and is null with one hand', () => {
    const d = createDescriber();
    const near = d.describe([hand(openPalm({ x: 0.4 }), 'left'), hand(openPalm({ x: 0.6 }), 'right')], 0).twoHandDistance!;
    const far = d.describe([hand(openPalm({ x: 0.2 }), 'left'), hand(openPalm({ x: 0.8 }), 'right')], 33).twoHandDistance!;
    expect(far).toBeGreaterThan(near);
    expect(d.describe([hand(openPalm())], 66).twoHandDistance).toBeNull();
  });
  it('one noisy frame does not flip a finger state, two in a row do', () => {
    const d = createDescriber();
    for (let i = 0; i < 4; i++) d.describe([hand(openPalm())], i * 33);
    expect(d.describe([hand(fist())], 4 * 33).hands[0].fingers.index).toBe('extended');
    d.describe([hand(openPalm())], 5 * 33);
    d.describe([hand(fist())], 6 * 33);
    expect(d.describe([hand(fist())], 7 * 33).hands[0].fingers.index).toBe('curled');
  });
  it('a hand that leaves and returns has velocity 0 and fresh finger states on its first frame back', () => {
    const d = createDescriber();
    for (let i = 0; i < 4; i++) d.describe([hand(openPalm({ x: 0.2 }))], i * 33);
    d.describe([], 4 * 33);
    const back = d.describe([hand(fist({ x: 0.8 }))], 5 * 33).hands[0];
    expect(back.velocity).toEqual({ x: 0, y: 0 });
    expect(back.fingers.index).toBe('curled');
  });
});
