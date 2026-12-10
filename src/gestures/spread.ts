import { POSE_CHANGE_S, ZOOM_DEADBAND, ZOOM_FOLLOW, ZOOM_HOLD_S, ZOOM_MAX_STEP, ZOOM_STEP } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const bounded = (factor: number) => Math.min(ZOOM_MAX_STEP, Math.max(1 / ZOOM_MAX_STEP, factor));

// Index and middle out, ring and pinky curled (the scroll pose): the gap between the two fingertips, in palm widths, sets the zoom.
// It owns the hand only while the gap is changing, so the same pose still scrolls when the fingers hold still.
// The zoom follows the gap in small steps both ways, one smooth adjustment (the user, 2026-12-10), but only while the gap keeps really
// moving: a change of ZOOM_STEP within ZOOM_HOLD_S. So wobble (smaller than that) neither starts a zoom nor keeps one going,
// and a hand held in the pose goes back to scrolling.
export function spreadRecognizer(): Recognizer {
  const slots: Partial<Record<Side, { ref: number; anchor: number; moved: number }>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side), f = h?.fingers;
        if (!h || !f || f.index !== 'extended' || f.middle !== 'extended' || f.ring !== 'curled' || f.pinky !== 'curled') { delete slots[side]; continue; }
        const gap = dist(h.landmarks[8], h.landmarks[12]) / h.size, s = slots[side] ??= { ref: gap, anchor: gap, moved: -Infinity };
        if (Math.abs(gap - s.anchor) > ZOOM_STEP) { s.anchor = gap; s.moved = t; }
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
