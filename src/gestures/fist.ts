import type { PairState } from './spread';
import { FIST_HOLD_S, FIST_MOVE, FIST_STILL_RADIUS, LOSS_GRACE_S, POSE_CHANGE_S, POSE_HOLD_S, POSE_RUN_GAP_S } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
type Slot = {
  ref: Pt; // where the last pan was
  stillRef: Pt; stillSince: number; // the hold counts from when the fist last moved
  armed: boolean; // false for a fist that just closed from a palm or let go of a pair: it does not pan until it has moved
  pausable: boolean; // false for a fist let go of by a pair, until it moves; any other still fist plays or pauses after FIST_HOLD_S
  fired: boolean; // play/pause already happened: not again until the fist opens
  lastSeen: number;
};
type Fingers = Record<string, string>;
const isFist = (f: Fingers) => f.index === 'curled' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';
const isPalm = (f: Fingers) => f.index === 'extended' && f.middle === 'extended' && f.ring === 'extended' && f.pinky === 'extended';
const far = (a: Pt, b: Pt, d: number) => Math.hypot(a.x - b.x, a.y - b.y) > d;
const copy = (p: Pt): Pt => ({ x: p.x, y: p.y });
// A stretch of fist frames; a flicker shorter than POSE_RUN_GAP_S does not break it. spent: this fist already did something (played or
// paused, or rested and then moved past FIST_STILL_RADIUS; smaller drift pans but is no move), so opening it is the end of that, not
// gesture 9. rested: held still POSE_HOLD_S at some point; a fist raised into view moves on its way up before it rests, and opening it
// is still gesture 9. A new fist starts fresh.
type Run = { since: number; last: number; spent?: true; rested?: true };
const extend = <R extends Run>(run: R | null, t: number): R | Run => (run && t - run.last <= POSE_RUN_GAP_S ? { ...run, last: t } : { since: t, last: t });
const heldAndRecent = (run: Run | null, t: number) => run !== null && run.last - run.since >= POSE_HOLD_S && t - run.last <= POSE_CHANGE_S;

// A closed hand (the thumb does not matter). Moving it pans: the content follows the hand.
// Holding it still for FIST_HOLD_S plays or pauses.
export function fistRecognizer(pair: PairState = { until: -Infinity }): Recognizer {
  const slots: Partial<Record<Side, Slot>> = {};
  const palmAt: Partial<Record<Side, number>> = {}; // when each hand was last an open palm
  const fistRun: Partial<Record<Side, Run & { still: number }>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        if (!h) { if (slots[side] && t - slots[side]!.lastSeen > LOSS_GRACE_S) delete slots[side]; continue; } // a short dropout keeps the hold
        if (!isFist(h.fingers)) {
          delete slots[side];
          if (isPalm(h.fingers)) {
            palmAt[side] = t;
            // A fist that was held still, then an open palm: full screen on or off (gesture 9 toggles). A fist that was panning does not count.
            const f = fistRun[side];
            if (f && !f.spent && f.still >= POSE_HOLD_S && heldAndRecent(f, t)) { events.push({ type: 'fullscreen', on: 'toggle' }); delete fistRun[side]; }
          }
          continue;
        }
        owns.push(side);
        const at = h.landmarks[0];
        const s = slots[side] ??= {
          ref: copy(at), stillRef: copy(at), stillSince: t, fired: false, lastSeen: t,
          armed: !(t - (palmAt[side] ?? -Infinity) <= POSE_CHANGE_S || t < pair.until), pausable: !(t < pair.until),
        };
        s.lastSeen = t;
        const moved = far(at, s.stillRef, FIST_STILL_RADIUS);
        if (moved) { s.stillRef = copy(at); s.stillSince = t; s.pausable = true; if (!s.armed) { s.armed = true; s.ref = copy(at); } }
        fistRun[side] = { ...extend(fistRun[side] ?? null, t), still: t - s.stillSince };
        if (s.fired) fistRun[side]!.spent = true;
        if (moved && fistRun[side]!.rested) fistRun[side]!.spent = true; // rested, then really moved: opening it is letting go of the page, not gesture 9
        if (t - s.stillSince >= POSE_HOLD_S) fistRun[side]!.rested = true;
        // An open palm closing into a fist does nothing to full screen: gesture 10 is dropped (the user, 2026-12-10); 9 toggles both ways.
        // Measured from the last pan, so slow movement adds up and a trembling hand does not pan.
        if (s.armed && far(at, s.ref, FIST_MOVE)) {
          events.push({ type: 'pan', dx: at.x - s.ref.x, dy: at.y - s.ref.y });
          s.ref = copy(at);
        }
        if (!moved && s.pausable && !s.fired && t - s.stillSince >= FIST_HOLD_S) { s.fired = true; events.push({ type: 'playpause' }); }
      }
      return { events, owns };
    },
  };
}
