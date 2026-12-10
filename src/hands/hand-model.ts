import type { Hand, Landmark, RawHand } from './types';

// reach 0..1 (higher sees smaller, farther hands) -> the smallest palm width that still counts.
export const reachToMinSize = (reach: number): number => 0.25 - 0.23 * Math.min(1, Math.max(0, reach));

// One-euro filter: smooth when the hand is still, light when it moves fast. Coordinates are fractions of the frame, so BETA must be
// large: at 0.05 it lagged a moving hand by ~130 ms and flattened swipes. 10 gives ~11 ms lag and keeps a tremble to about a third
// (measured 2026-12-10, tests in hand-model.test.ts and gestures/pipeline.test.ts).
const MIN_CUTOFF = 1.0, BETA = 10, D_CUTOFF = 1.0;
const alpha = (dt: number, cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff) / dt);

type Slot = { t: number; x: number[]; dx: number[] };

function smooth(slot: Slot | undefined, t: number, values: number[]): Slot {
  if (!slot) return { t, x: values, dx: values.map(() => 0) };
  const dt = t > slot.t ? (t - slot.t) / 1000 : 1 / 30;
  const dx = values.map((v, i) => slot.dx[i] + alpha(dt, D_CUTOFF) * ((v - slot.x[i]) / dt - slot.dx[i]));
  const x = values.map((v, i) => slot.x[i] + alpha(dt, MIN_CUTOFF + BETA * Math.abs(dx[i])) * (v - slot.x[i]));
  return { t, x, dx };
}

const flat = (lm: Landmark[]) => lm.flatMap((p) => [p.x, p.y, p.z]);
const unflat = (v: number[]): Landmark[] => Array.from({ length: v.length / 3 }, (_, i) => ({ x: v[i * 3], y: v[i * 3 + 1], z: v[i * 3 + 2] }));
const palmWidth = (lm: Landmark[]) => Math.hypot(lm[5].x - lm[17].x, lm[5].y - lm[17].y);

// One hand: MediaPipe's label can flip for a frame, so a hand that is still where a tracked hand just was keeps that hand's side.
function sideOfSingle(h: { label: 'Left' | 'Right'; landmarks: Landmark[] }, slots: Partial<Record<'left' | 'right', Slot>>): 'left' | 'right' {
  for (const side of ['left', 'right'] as const) {
    const s = slots[side];
    if (s && Math.hypot(s.x[0] - h.landmarks[0].x, s.x[1] - h.landmarks[0].y) < 0.15) return side;
  }
  return h.label === 'Left' ? 'right' : 'left';
}

export function createHandModel() {
  let slots: Partial<Record<'left' | 'right', Slot>> = {};
  return {
    update(raw: RawHand[], time: number, minSize: number): Hand[] {
      // The camera image is unmirrored, the preview is mirrored: flip x here, once, so everything after is in the user's view.
      const seen = raw
        .map((h) => ({ ...h, landmarks: h.landmarks.map((p) => ({ ...p, x: 1 - p.x })) }))
        .filter((h) => palmWidth(h.landmarks) >= minSize);
      // MediaPipe assumes a mirrored input, so for our unmirrored frames its Left is the user's right hand.
      // With two hands its labels are not reliable (it can call both Left), so position decides.
      const sided = seen.length === 2
        ? [...seen].sort((a, b) => a.landmarks[0].x - b.landmarks[0].x).map((h, i) => ({ h, side: (i === 0 ? 'left' : 'right') as 'left' | 'right' })) // shortcut: crossed hands swap sides
        : seen.map((h) => ({ h, side: sideOfSingle(h, slots) }));
      const next: typeof slots = {};
      const out = sided.map(({ h, side }) => {
        const slot = smooth(slots[side], time, flat(h.landmarks));
        next[side] = slot;
        const landmarks = unflat(slot.x);
        return { side, score: h.score, landmarks, size: palmWidth(landmarks), world: h.world, gesture: h.gesture };
      });
      slots = next; // a side that was absent loses its history, so a returning hand starts fresh
      return out;
    },
  };
}
