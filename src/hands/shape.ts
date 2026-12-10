import type { Landmark, ModelGesture } from './types';

// The hand shapes of the gesture set (vault/gestures.md, "New set"). 'none': no shape the set uses.
export type Shape = 'palm' | 'fist' | 'point' | 'twoPoint' | 'v' | 'thumbUp' | 'thumbDown' | 'pinch' | 'three' | 'l' | 'none';

// The trained model's names; ILoveYou and None are not used.
const MODEL: Record<string, Shape> = { Open_Palm: 'palm', Closed_Fist: 'fist', Pointing_Up: 'point', Victory: 'v', Thumb_Up: 'thumbUp', Thumb_Down: 'thumbDown' };
export const MODEL_MIN_SCORE = 0.55; // a label scored lower counts as no shape

// Our own rules, for the four shapes the model does not know. First guesses from the check page; tune on the user's recordings.
// Lengths are in palm lengths (wrist to middle knuckle), measured on the world points (true 3D, so a turned hand does not shrink them).
const STRAIGHT = 0.8; // knuckle-to-tip distance over the finger's length: 1 is straight, a curled finger is far lower
const THUMB_AWAY = 0.9; // thumb tip to the ring knuckle: a tucked thumb lies near it, a thumb held out is far
const PINCH_GAP = 0.3; // thumb tip to index tip: under this they touch
const INDEX_REACH = 1.1; // index tip to wrist: a pinch holds the index out, a fist folds it in (its thumb also lies near the index)
const TOGETHER = 1.6; // index and middle tips over their knuckles' gap: held together about 1, a V spreads them 2.5 or more

const d3 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const CHAINS = { index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] } as const;
const straight = (w: Landmark[], [a, b, c, d]: readonly number[]) => d3(w[a], w[d]) / (d3(w[a], w[b]) + d3(w[b], w[c]) + d3(w[c], w[d])) > STRAIGHT;

// landmarks: the image points, for which way is up (y grows downward; mirroring does not change up or sideways).
export function shapeOf(h: { gesture: ModelGesture; world: Landmark[]; landmarks: Landmark[] }): Shape {
  const w = h.world, img = h.landmarks;
  if (w.length === 21) {
    const palm = Math.max(d3(w[0], w[9]), 1e-6);
    const out = { index: straight(w, CHAINS.index), middle: straight(w, CHAINS.middle), ring: straight(w, CHAINS.ring), pinky: straight(w, CHAINS.pinky) };
    const thumbOut = d3(w[4], w[13]) / palm > THUMB_AWAY;
    if (d3(w[4], w[8]) / palm < PINCH_GAP && d3(w[8], w[0]) / palm > INDEX_REACH) return 'pinch';
    if (thumbOut && out.index && out.middle && !out.ring && !out.pinky) return 'three';
    if (out.index && out.middle && !out.ring && !out.pinky && d3(w[8], w[12]) < TOGETHER * d3(w[5], w[9])) return 'twoPoint'; // the model calls it V or point
    const thumb = { x: img[4].x - img[2].x, y: img[4].y - img[2].y }, index = { x: img[8].x - img[5].x, y: img[8].y - img[5].y };
    const thumbUp = thumb.y < 0 && -thumb.y > Math.abs(thumb.x), sideways = Math.abs(index.x) > Math.abs(index.y);
    if (thumbOut && thumbUp && out.index && sideways && !out.middle && !out.ring && !out.pinky) return 'l';
  }
  return h.gesture.score >= MODEL_MIN_SCORE ? MODEL[h.gesture.name] ?? 'none' : 'none';
}
