import type { PairState } from './spread';
import { FIST_HOLD_S, FIST_MOVE, FIST_STILL_RADIUS, LOSS_GRACE_S, POSE_CHANGE_S, POSE_HOLD_S, POSE_RUN_GAP_S } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
type Slot = {
  ref: Pt; // where the last pan was
  stillRef: Pt; stillSince: number; // the hold counts from when the fist last moved
  armed: boolean; // false for a fist that just closed from a palm or let go of a pair: it neither pans nor pauses until it has moved
  fired: boolean; // play/pause already happened: not again until the fist opens
  lastSeen: number;
};
type Fingers = Record<string, string>;
const isFist = (f: Fingers) => f.index === 'curled' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';
const isPalm = (f: Fingers) => f.index === 'extended' && f.middle === 'extended' && f.ring === 'extended' && f.pinky === 'extended';
const far = (a: Pt, b: Pt, d: number) => Math.hypot(a.x - b.x, a.y - b.y) > d;
const copy = (p: Pt): Pt => ({ x: p.x, y: p.y });
// A stretch of frames in one pose; a flicker shorter than POSE_RUN_GAP_S does not break it. spent: this stretch already did a gesture
// (full screen on or off, play/pause), so the hand relaxing out of it is not read as the opposite gesture (the user, 2026-12-10).
// A new stretch, after the hand leaves the camera or makes another shape, starts fresh.
type Run = { since: number; last: number; spent?: true };
const extend = <R extends Run>(run: R | null, t: number): R | Run => (run && t - run.last <= POSE_RUN_GAP_S ? { ...run, last: t } : { since: t, last: t });
const heldAndRecent = (run: Run | null, t: number) => run !== null && run.last - run.since >= POSE_HOLD_S && t - run.last <= POSE_CHANGE_S;

// A closed hand (the thumb does not matter). Moving it pans: the content follows the hand.
// Holding it still for FIST_HOLD_S plays or pauses.
export function fistRecognizer(pair: PairState = { until: -Infinity }): Recognizer {
  const slots: Partial<Record<Side, Slot>> = {};
  const palmAt: Partial<Record<Side, number>> = {}; // when each hand was last an open palm
  const palmRun: Partial<Record<Side, Run>> = {}, fistRun: Partial<Record<Side, Run & { still: number }>> = {};
  const closing: Partial<Record<Side, true>> = {}; // palm -> fist seen, waiting for the fist to hold still before it counts as "leave full screen"
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        if (!h) { if (slots[side] && t - slots[side]!.lastSeen > LOSS_GRACE_S) delete slots[side]; continue; } // a short dropout keeps the hold
        if (!isFist(h.fingers)) {
          delete slots[side];
          delete closing[side];
          if (isPalm(h.fingers)) {
            palmAt[side] = t;
            palmRun[side] = extend(palmRun[side] ?? null, t);
            // A fist that was held still, then an open palm: full screen on. A fist that was panning does not count.
            const f = fistRun[side];
            if (f && !f.spent && f.still >= POSE_HOLD_S && heldAndRecent(f, t)) { events.push({ type: 'fullscreen', on: true }); delete fistRun[side]; palmRun[side]!.spent = true; }
          }
          continue;
        }
        owns.push(side);
        const at = h.landmarks[0];
        const s = slots[side] ??= {
          ref: copy(at), stillRef: copy(at), stillSince: t, fired: false, lastSeen: t,
          armed: !(t - (palmAt[side] ?? -Infinity) <= POSE_CHANGE_S || t < pair.until),
        };
        s.lastSeen = t;
        const moved = far(at, s.stillRef, FIST_STILL_RADIUS);
        if (moved) { s.stillRef = copy(at); s.stillSince = t; if (!s.armed) { s.armed = true; s.ref = copy(at); } }
        fistRun[side] = { ...extend(fistRun[side] ?? null, t), still: t - s.stillSince };
        if (s.fired) fistRun[side]!.spent = true;
        // A palm, then a fist that holds still: full screen off. Grabbing the content right away (moving) is a pan instead.
        if (!closing[side] && !palmRun[side]?.spent && heldAndRecent(palmRun[side] ?? null, t)) { closing[side] = true; delete palmRun[side]; }
        if (closing[side]) {
          if (moved) delete closing[side];
          else if (t - s.stillSince >= POSE_HOLD_S) { events.push({ type: 'fullscreen', on: false }); delete closing[side]; fistRun[side]!.spent = true; }
        }
        // Measured from the last pan, so slow movement adds up and a trembling hand does not pan.
        if (s.armed && far(at, s.ref, FIST_MOVE)) {
          events.push({ type: 'pan', dx: at.x - s.ref.x, dy: at.y - s.ref.y });
          s.ref = copy(at);
        }
        if (!moved && s.armed && !s.fired && t - s.stillSince >= FIST_HOLD_S) { s.fired = true; events.push({ type: 'playpause' }); }
      }
      return { events, owns };
    },
  };
}
