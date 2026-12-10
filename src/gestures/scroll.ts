import { SCROLL_DEADBAND } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

// Index and middle out, ring and pinky curled; the thumb does not matter.
export function twoFingerScrollRecognizer(): Recognizer {
  const lastY: Partial<Record<Side, number>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [];
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side), f = h?.fingers;
        if (!h || !f || f.index !== 'extended' || f.middle !== 'extended' || f.ring !== 'curled' || f.pinky !== 'curled') { delete lastY[side]; continue; }
        owns.push(side);
        const x = (h.landmarks[8].x + h.landmarks[12].x) / 2, y = (h.landmarks[8].y + h.landmarks[12].y) / 2, before = lastY[side];
        lastY[side] = y;
        if (before !== undefined && Math.abs(y - before) > SCROLL_DEADBAND) events.push({ type: 'scroll', hand: side, dy: y - before, x, y });
      }
      return { events, owns };
    },
  };
}
