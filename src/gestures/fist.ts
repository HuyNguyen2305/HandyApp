import { FIST_MOVE } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Slot = { ref: { x: number; y: number } };
const isFist = (f: Record<string, string>) => f.index === 'curled' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';

// A closed hand: moving it pans (the content follows the hand). The thumb does not matter.
export function fistRecognizer(): Recognizer {
  const slots: Partial<Record<Side, Slot>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [];
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        if (!h || !isFist(h.fingers)) { delete slots[side]; continue; }
        owns.push(side);
        const at = h.landmarks[0], s = slots[side] ??= { ref: at };
        // Measured from the last pan, so slow movement adds up and a trembling hand does not pan.
        if (Math.hypot(at.x - s.ref.x, at.y - s.ref.y) > FIST_MOVE) {
          events.push({ type: 'pan', dx: at.x - s.ref.x, dy: at.y - s.ref.y });
          s.ref = { x: at.x, y: at.y };
        }
      }
      return { events, owns };
    },
  };
}
