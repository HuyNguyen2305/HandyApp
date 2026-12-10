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

// The zoom shape (the user, 2026-12-10): thumb, index and middle tips together (open 0), or spread like a "3" with the thumb out (open 1);
// ring and pinky curled. Closed, the index and middle bend down to meet the thumb, so they read as curled, as bunched fingers do on camera.
const BLOOM_CLOSED: Record<number, [number, number]> = { 3: [-0.75, -1.0], 4: [-0.34, -1.27], 7: [-0.45, -1.5], 8: [-0.38, -1.32], 11: [-0.22, -1.5], 12: [-0.3, -1.32] };
export const bloom = (open: number, at?: Parameters<typeof hand>[1]) => {
  const lm = hand({ thumb: 'extended', fingers: { ...all('curled'), index: 'extended', middle: 'extended' } }, at);
  const { x = 0.5, y = 0.8, scale = 0.2 } = at ?? {};
  for (const [i, [cx, cy]] of Object.entries(BLOOM_CLOSED)) {
    const p = lm[+i], c = { x: x + cx * scale, y: y + cy * scale };
    lm[+i] = { x: c.x + (p.x - c.x) * open, y: c.y + (p.y - c.y) * open, z: 0 };
  }
  return lm;
};

// A closed hand with the thumb pointing straight up (or down): the thumb knuckle stays, the tip is a palm width or more above (below) it.
const thumbTo = (tipY: number, midY: number, at?: Parameters<typeof hand>[1]) => {
  const lm = hand({ thumb: 'extended', fingers: all('curled') }, at);
  const { x = 0.5, y = 0.8, scale = 0.2 } = at ?? {};
  lm[3] = { x: x - 0.9 * scale, y: y + midY * scale, z: 0 };
  lm[4] = { x: x - 0.9 * scale, y: y + tipY * scale, z: 0 };
  return lm;
};
export const thumbUp = (at?: Parameters<typeof hand>[1]) => thumbTo(-1.6, -1.0, at);
export const thumbDown = (at?: Parameters<typeof hand>[1]) => thumbTo(0.6, 0.0, at);
