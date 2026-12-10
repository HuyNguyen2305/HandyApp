import type { GestureEvent, Recognizer } from './types';
import type { HandFrame } from '../hands/types';
import { fistRecognizer } from './fist';
import { pinchRecognizer } from './pinch';
import { spreadRecognizer, twoFistZoomRecognizer } from './spread';
import { pointerRecognizer } from './pointer';
import { swipeRecognizer } from './swipe';
import { thumbRecognizer } from './thumb';
import { twoFingerScrollRecognizer } from './scroll';

// Priority order: the first recognizer decides first and can hide a hand from the rest.
export function defaultRecognizers(): Recognizer[] {
  const pair = { until: -Infinity }; // lets the fist recognizer know a pair of fists just ended
  return [twoFistZoomRecognizer(pair), thumbRecognizer(), spreadRecognizer(), pinchRecognizer(), fistRecognizer(pair), twoFingerScrollRecognizer(), swipeRecognizer(), pointerRecognizer()];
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
      // A recognizer that lets go of a hand says pointer-lost, but the next one may point with it in the same frame.
      const pointing = new Set(out.flatMap((e) => (e.type === 'pointer' ? [e.hand] : [])));
      // No pause between gestures (the user, 2026-12-10: "real time, no delay"); each recognizer ignores the hand coming back itself.
      return out.filter((e) => !(e.type === 'pointer-lost' && pointing.has(e.hand)));
    },
  };
}
