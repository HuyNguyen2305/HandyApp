import { FIST_HOLD_S, FIST_MOVE, FIST_STILL_RADIUS, POSE_CHANGE_S } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
type Slot = {
  ref: Pt; // where the last pan was
  stillRef: Pt; stillSince: number; // the hold counts from when the fist last moved
  armed: boolean; // false for a fist that just closed from an open palm, until it moves
  fired: boolean; // play/pause already happened: not again until the fist opens
};
type Fingers = Record<string, string>;
const isFist = (f: Fingers) => f.index === 'curled' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';
const isPalm = (f: Fingers) => f.index === 'extended' && f.middle === 'extended' && f.ring === 'extended' && f.pinky === 'extended';
const far = (a: Pt, b: Pt, d: number) => Math.hypot(a.x - b.x, a.y - b.y) > d;

// A closed hand (the thumb does not matter). Moving it pans: the content follows the hand.
// Holding it still for FIST_HOLD_S plays or pauses.
export function fistRecognizer(): Recognizer {
  const slots: Partial<Record<Side, Slot>> = {};
  const palmAt: Partial<Record<Side, number>> = {}; // when each hand was last an open palm
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        if (h && isPalm(h.fingers)) palmAt[side] = t;
        if (!h || !isFist(h.fingers)) { delete slots[side]; continue; }
        owns.push(side);
        const at = h.landmarks[0];
        let s = slots[side];
        if (!s) {
          const fromPalm = t - (palmAt[side] ?? -Infinity) <= POSE_CHANGE_S;
          s = slots[side] = { ref: at, stillRef: at, stillSince: t, armed: !fromPalm, fired: false };
        }
        // Measured from the last pan, so slow movement adds up and a trembling hand does not pan.
        if (far(at, s.ref, FIST_MOVE)) {
          events.push({ type: 'pan', dx: at.x - s.ref.x, dy: at.y - s.ref.y });
          s.ref = { x: at.x, y: at.y };
        }
        if (far(at, s.stillRef, FIST_STILL_RADIUS)) { s.stillRef = { x: at.x, y: at.y }; s.stillSince = t; s.armed = true; }
        else if (s.armed && !s.fired && t - s.stillSince >= FIST_HOLD_S) { s.fired = true; events.push({ type: 'playpause' }); }
      }
      return { events, owns };
    },
  };
}
