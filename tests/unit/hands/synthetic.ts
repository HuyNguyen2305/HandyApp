import type { Landmark } from '../../../src/hands/types';

// A flat, upright hand with a palm width of 1 unit (landmark 5 to 17), wrist at the origin, y pointing down like an image.
// MCP row: index 5, middle 9, ring 13, pinky 17 at y = -1. Fingers go up (smaller y).
type Finger = 'index' | 'middle' | 'ring' | 'pinky';
const X: Record<Finger, number> = { index: -0.5, middle: -0.17, ring: 0.17, pinky: 0.5 };
const FIRST: Record<Finger, number> = { index: 5, middle: 9, ring: 13, pinky: 17 };

export type Pose = { thumb: 'extended' | 'curled'; fingers: Record<Finger, 'extended' | 'curled'>; pinch?: number };

const finger = (f: Finger, state: 'extended' | 'curled'): [number, number][] => {
  const x = X[f];
  return state === 'extended' ? [[x, -1], [x, -1.45], [x, -1.8], [x, -2.1]] : [[x, -1], [x, -1.4], [x, -1.2], [x, -0.9]];
};

export function hand(pose: Pose, at: { x?: number; y?: number; scale?: number } = {}): Landmark[] {
  const pts: [number, number][] = new Array(21);
  pts[0] = [0, 0];
  const thumbOut: [number, number][] = [[-0.5, -0.2], [-0.9, -0.5], [-1.2, -0.75], [-1.5, -1.0]];
  const thumbIn: [number, number][] = [[-0.5, -0.2], [-0.9, -0.5], [-0.9, -0.8], [-0.3, -0.7]];
  const thumb = pose.thumb === 'extended' ? thumbOut : thumbIn;
  thumb.forEach((p, i) => { pts[1 + i] = p; });
  for (const f of Object.keys(X) as Finger[]) finger(f, pose.fingers[f]).forEach((p, i) => { pts[FIRST[f] + i] = p; });
  if (pose.pinch !== undefined) { // thumb tip moves from its open position to the index tip
    const a = pose.pinch, open = thumbOut[3], target = pts[8];
    pts[4] = [target[0] + (open[0] - target[0]) * a, target[1] + (open[1] - target[1]) * a];
  }
  const { x = 0.5, y = 0.8, scale = 0.2 } = at;
  return pts.map(([px, py]) => ({ x: x + px * scale, y: y + py * scale, z: 0 }));
}

const all = (s: 'extended' | 'curled') => ({ index: s, middle: s, ring: s, pinky: s });
export const openPalm = (at?: Parameters<typeof hand>[1]) => hand({ thumb: 'extended', fingers: all('extended') }, at);
export const fist = (at?: Parameters<typeof hand>[1]) => hand({ thumb: 'curled', fingers: all('curled') }, at);
export const point = (at?: Parameters<typeof hand>[1]) => hand({ thumb: 'curled', fingers: { ...all('curled'), index: 'extended' } }, at);
export const pinch = (amount: number, at?: Parameters<typeof hand>[1]) => hand({ thumb: 'extended', fingers: { ...all('curled'), index: 'extended' }, pinch: amount }, at);

// Index and middle out, the rest curled, thumb tucked. spread: how far each of the two tips leans away from the other, in palm
// widths (0: the fingers held together, as in the two-finger point; 0.4: a V).
export const twoFingers = (spread: number, at?: Parameters<typeof hand>[1]) => {
  const { x = 0.5, y = 0.8, scale = 0.2 } = at ?? {};
  const lm = hand({ thumb: 'curled', fingers: { ...all('curled'), index: 'extended', middle: 'extended' } }, { x: 0, y: 0, scale: 1 });
  const lean = (i: number, dir: number) => dir * spread * (-1 - lm[i].y) / 1.1; // grows along the finger, so it stays straight
  return lm.map((p, i) => ({ x: x + (p.x + ([6, 7, 8].includes(i) ? lean(i, -1) : [10, 11, 12].includes(i) ? lean(i, 1) : 0)) * scale, y: y + p.y * scale, z: 0 }));
};

// A closed hand with the thumb pointing straight up: the thumb knuckle stays, the tip is a palm width or more above it.
const thumbTo = (tipY: number, midY: number, at?: Parameters<typeof hand>[1]) => {
  const lm = hand({ thumb: 'extended', fingers: all('curled') }, at);
  const { x = 0.5, y = 0.8, scale = 0.2 } = at ?? {};
  lm[3] = { x: x - 0.9 * scale, y: y + midY * scale, z: 0 };
  lm[4] = { x: x - 0.9 * scale, y: y + tipY * scale, z: 0 };
  return lm;
};
export const thumbUp = (at?: Parameters<typeof hand>[1]) => thumbTo(-1.6, -1.0, at);

// An L: thumb and index out, the rest curled, the hand turned a quarter so the index points sideways and the thumb up.
export const lShape = (at?: Parameters<typeof hand>[1]) => {
  const { x = 0.5, y = 0.8, scale = 0.2 } = at ?? {};
  const lm = hand({ thumb: 'extended', fingers: { ...all('curled'), index: 'extended' } }, { x: 0, y: 0, scale: 1 });
  return lm.map((p) => ({ x: x - p.y * scale, y: y + p.x * scale, z: 0 })); // (x, y) -> (-y, x): up becomes right
};
