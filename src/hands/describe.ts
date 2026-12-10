import { shapeOf } from './shape';
import type { Hand, HandFrame } from './types';

// Each hand's shape, and how far apart two hands are (wrist to wrist, in frame widths).
export function describe(hands: Hand[], time: number): HandFrame {
  const [a, b] = hands;
  return {
    time,
    hands: hands.map((h) => ({ ...h, shape: shapeOf(h) })),
    twoHandDistance: hands.length === 2 ? Math.hypot(a.landmarks[0].x - b.landmarks[0].x, a.landmarks[0].y - b.landmarks[0].y) : null,
  };
}
