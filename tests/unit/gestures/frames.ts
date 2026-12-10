import type { Shape } from '../../../src/hands/shape';
import type { HandFrame, HandState } from '../../../src/hands/types';
import type { GestureEvent, Side } from '../../../src/gestures/types';

// A hand as the engine sees it: its shape and where its wrist is, in the mirrored view (x grows to the user's right, y down).
export type Pose = { side?: Side; shape: Shape; x?: number; y?: number };

export function frame(ms: number, poses: Pose[]): HandFrame {
  const hands: HandState[] = poses.map(({ side = 'right', shape, x = 0.5, y = 0.6 }) => ({
    side, shape, score: 0.9, size: 0.15, world: [], gesture: { name: 'None', score: 0 },
    landmarks: Array.from({ length: 21 }, () => ({ x, y, z: 0 })),
  }));
  const [a, b] = hands;
  return { time: ms, hands, twoHandDistance: b ? Math.hypot(a.landmarks[0].x - b.landmarks[0].x, a.landmarks[0].y - b.landmarks[0].y) : null };
}

// Feeds script(ms) to the engine at fps from `from` up to `to` ms and returns every event, in order.
export function play(engine: { update(f: HandFrame): GestureEvent[] }, script: (ms: number) => Pose[], to: number, fps = 30, from = 0): GestureEvent[] {
  const out: GestureEvent[] = [];
  for (let i = 0; ; i++) {
    const ms = from + (i * 1000) / fps;
    if (ms > to + 1e-9) return out;
    out.push(...engine.update(frame(ms, script(ms))));
  }
}

// A value moving linearly from a to b between ms0 and ms1, flat outside.
export const lerp = (ms: number, ms0: number, ms1: number, a: number, b: number) => a + (b - a) * Math.min(1, Math.max(0, (ms - ms0) / (ms1 - ms0)));
