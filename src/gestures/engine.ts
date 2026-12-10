import { GESTURE_PAUSE_S } from './thresholds';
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
  return [twoFistZoomRecognizer(pair), thumbRecognizer(), pinchRecognizer(), fistRecognizer(pair), spreadRecognizer(), twoFingerScrollRecognizer(), swipeRecognizer(), pointerRecognizer()];
}

const FINISHED = new Set<GestureEvent['type']>(['choose', 'open', 'options', 'swipe', 'fullscreen', 'playpause', 'confirm', 'sidebar']);

export function createGestureEngine(recognizers: Recognizer[] = defaultRecognizers()) {
  let pauseUntil = -Infinity;
  // The pointer always passes (it is only feedback), and so does the end of a drag (a drag must never be left open).
  const passes = (e: GestureEvent) => e.type === 'pointer' || e.type === 'pointer-lost' || (e.type === 'drag' && e.phase === 'end');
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
      const t = frame.time / 1000, kept: GestureEvent[] = [];
      for (const e of out) {
        if (e.type === 'pointer-lost' && pointing.has(e.hand)) continue;
        if (!passes(e) && t < pauseUntil) continue;
        kept.push(e);
        if (FINISHED.has(e.type)) pauseUntil = t + GESTURE_PAUSE_S;
      }
      return kept;
    },
  };
}
