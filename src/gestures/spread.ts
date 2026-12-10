import { LET_GO_S, PINCH_OFF, PINCH_ON, POSE_CHANGE_S, STILL_BAND, ZOOM_DEADBAND, ZOOM_FOLLOW, ZOOM_HOLD_S, ZOOM_MAX_STEP, ZOOM_START_S, ZOOM_STEP } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const bounded = (factor: number) => Math.min(ZOOM_MAX_STEP, Math.max(1 / ZOOM_MAX_STEP, factor));

// Index out, middle, ring and pinky curled, thumb and index tips apart (the thumb is not checked: moving toward the index it reads as
// curled): the distance between the tips sets the zoom, like two fingers on a phone
// (the user, 2026-12-10; the V shape only scrolls). Measured in palm lengths (wrist to middle knuckle), which, unlike the palm width,
// does not shrink when the hand turns sideways. The zoom follows the distance in small steps both ways, but only while it keeps really
// moving (ZOOM_STEP within ZOOM_HOLD_S): wobble and an L-shaped hand that points do not zoom. It starts only after the distance has
// moved one way for ZOOM_START_S, so a hand changing shape (pointing to thumbs up) is not a zoom. Tips touching is a pinch: the hand
// is the drag's until the tips part past PINCH_OFF (the drag's own limits), and the fingers opening after it are letting go, not a
// zoom, until they pause.
const zoomShape = (f: Record<string, string>) => f.index === 'extended' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';
export function spreadRecognizer(): Recognizer {
  const slots: Partial<Record<Side, { ref: number; anchor: number; moved: number; last: number; dir: number; dirSince: number; letGo: boolean }>> = {};
  const down: Partial<Record<Side, boolean>> = {}, released: Partial<Record<Side, number>> = {}; // pinched, and when it last let go
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        if (h && h.pinch < PINCH_ON) down[side] = true;
        else if (h && down[side] && h.pinch >= PINCH_OFF) { down[side] = false; released[side] = t; }
        if (!h || !zoomShape(h.fingers) || down[side]) { delete slots[side]; continue; }
        const lm = h.landmarks, gap = dist(lm[4], lm[8]) / Math.max(dist(lm[0], lm[9]), 1e-3);
        const s = slots[side] ??= { ref: gap, anchor: gap, moved: -Infinity, last: gap, dir: 0, dirSince: t, letGo: t - (released[side] ?? -Infinity) < LET_GO_S };
        const dir = Math.abs(gap - s.last) < STILL_BAND ? 0 : Math.sign(gap - s.last); // 0: still
        if (dir !== s.dir) { s.dir = dir; s.dirSince = t; }
        s.last = gap;
        if (s.letGo) { // just after a pinch: follow the opening fingers silently until they pause
          s.ref = s.anchor = gap;
          if (dir === 0 && t - s.dirSince >= ZOOM_START_S) s.letGo = false;
          continue;
        }
        const zooming = t - s.moved <= ZOOM_HOLD_S, steady = s.dir !== 0 && t - s.dirSince >= ZOOM_START_S;
        if (Math.abs(gap - s.anchor) > ZOOM_STEP && (zooming || steady)) { s.anchor = gap; s.moved = t; }
        if (t - s.moved > ZOOM_HOLD_S) continue;
        owns.push(side);
        if (Math.abs(gap - s.ref) > ZOOM_FOLLOW) {
          const factor = bounded(gap / Math.max(s.ref, 1e-3));
          events.push({ type: 'zoom', factor });
          s.ref *= factor; // what the bound held back comes next frame
        }
      }
      return { events, owns };
    },
  };
}

// Shared with the fist recognizer: a fist let go of by a pair is not a fresh deliberate fist for a moment.
export type PairState = { until: number };

// Both hands closed: the distance between the wrists sets the zoom. It owns both hands for as long as both are fists.
// Like two fingers, one smooth adjustment: apart zooms in, back together zooms out.
export function twoFistZoomRecognizer(pair: PairState = { until: -Infinity }): Recognizer {
  let ref: number | null = null;
  const closed = (f: Record<string, string>) => f.index === 'curled' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';
  return {
    update(frame) {
      const events: GestureEvent[] = [];
      if (frame.hands.length !== 2 || frame.twoHandDistance === null || !frame.hands.every((h) => closed(h.fingers))) { ref = null; return { events, owns: [] }; }
      pair.until = frame.time / 1000 + POSE_CHANGE_S;
      const d = frame.twoHandDistance;
      if (ref === null) ref = d;
      else if (Math.abs(d / ref - 1) > ZOOM_DEADBAND) { const factor = bounded(d / ref); events.push({ type: 'zoom', factor }); ref *= factor; }
      return { events, owns: ['left', 'right'] };
    },
  };
}
