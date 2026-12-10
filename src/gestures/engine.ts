import type { GestureEvent, Recognizer } from './types';
import type { HandFrame } from '../hands/types';
import { pointerRecognizer } from './pointer';

// Priority order: the first recognizer decides first and can hide a hand from the rest.
export function defaultRecognizers(): Recognizer[] {
  return [pointerRecognizer()];
}

export function createGestureEngine(recognizers: Recognizer[] = defaultRecognizers()) {
  return {
    update(frame: HandFrame): GestureEvent[] {
      const out: GestureEvent[] = [];
      let seen = frame;
      for (const r of recognizers) {
        const { events, owns } = r.update(seen);
        out.push(...events);
        if (owns.length) {
          const hands = seen.hands.filter((h) => !owns.includes(h.side));
          seen = { ...seen, hands, twoHandDistance: hands.length === 2 ? seen.twoHandDistance : null };
        }
      }
      return out;
    },
  };
}
