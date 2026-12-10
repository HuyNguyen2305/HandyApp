import { createDescriber } from '../../../src/hands/describe';
import type { HandFrame, Landmark } from '../../../src/hands/types';
import type { Side } from '../../../src/gestures/types';

// Builds HandFrames the way the app does: the real describer, so fingers, pinch and velocity are real. Times are milliseconds.
export function frames() {
  const describer = createDescriber();
  return {
    at(time: number, hands: { side: Side; landmarks: Landmark[] }[]): HandFrame {
      return describer.describe(
        hands.map(({ side, landmarks }) => ({ side, score: 0.9, world: [], gesture: { name: 'None', score: 0 }, landmarks, size: Math.hypot(landmarks[5].x - landmarks[17].x, landmarks[5].y - landmarks[17].y) })),
        time,
      );
    },
  };
}

// Runs a pose over a time span at 30 fps and collects what the engine or recognizer returns for every frame.
export function run<T>(f: ReturnType<typeof frames>, from: number, to: number, hands: (t: number) => { side: Side; landmarks: Landmark[] }[], feed: (frame: HandFrame) => T[]): T[] {
  const out: T[] = [];
  for (let t = from; t <= to + 1e-6; t += 1000 / 30) out.push(...feed(f.at(t, hands(t))));
  return out;
}
