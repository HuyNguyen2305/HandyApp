import { POSE_CHANGE_S, ZOOM_DEADBAND, ZOOM_HOLD_S, ZOOM_MAX_STEP, ZOOM_STEP } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const bounded = (factor: number) => Math.min(ZOOM_MAX_STEP, Math.max(1 / ZOOM_MAX_STEP, factor));

// Index and middle out, ring and pinky curled (the scroll pose): the gap between the two fingertips, in palm widths, sets the zoom.
// It owns the hand only while the gap is changing, so the same pose still scrolls when the fingers hold still.
// Once it zooms one way, the fingers coming back are the hand relaxing (the user, 2026-12-10): they are followed silently
// until the hand leaves the pose or the camera. Spreading again still zooms in.
export function spreadRecognizer(): Recognizer {
  const slots: Partial<Record<Side, { ref: number; lastZoom: number; dir: number }>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side), f = h?.fingers;
        if (!h || !f || f.index !== 'extended' || f.middle !== 'extended' || f.ring !== 'curled' || f.pinky !== 'curled') { delete slots[side]; continue; }
        const gap = dist(h.landmarks[8], h.landmarks[12]) / h.size, s = slots[side] ??= { ref: gap, lastZoom: -Infinity, dir: 0 };
        // Measured from the last step, so a slow spread adds up; the step is absolute so wobble while scrolling is not a zoom.
        if (Math.abs(gap - s.ref) > ZOOM_STEP) {
          const dir = Math.sign(gap - s.ref);
          if (!s.dir || dir === s.dir) events.push({ type: 'zoom', factor: bounded(gap / Math.max(s.ref, 1e-3)) });
          s.dir ||= dir; s.ref = gap; s.lastZoom = t; // a silent step still keeps the hand, so relaxing is not read as a scroll
        }
        if (t - s.lastZoom <= ZOOM_HOLD_S) owns.push(side);
      }
      return { events, owns };
    },
  };
}

// Shared with the fist recognizer: a fist let go of by a pair is not a fresh deliberate fist for a moment.
export type PairState = { until: number };

// Both hands closed: the distance between the wrists sets the zoom. It owns both hands for as long as both are fists.
// Like two fingers, it only zooms the way it first went until the fists open: bringing the hands back is not a zoom out.
export function twoFistZoomRecognizer(pair: PairState = { until: -Infinity }): Recognizer {
  let ref: number | null = null, way = 0;
  const closed = (f: Record<string, string>) => f.index === 'curled' && f.middle === 'curled' && f.ring === 'curled' && f.pinky === 'curled';
  return {
    update(frame) {
      const events: GestureEvent[] = [];
      if (frame.hands.length !== 2 || frame.twoHandDistance === null || !frame.hands.every((h) => closed(h.fingers))) { ref = null; way = 0; return { events, owns: [] }; }
      pair.until = frame.time / 1000 + POSE_CHANGE_S;
      const d = frame.twoHandDistance;
      if (ref === null) ref = d;
      else if (Math.abs(d / ref - 1) > ZOOM_DEADBAND) {
        const dir = Math.sign(d - ref);
        if (!way || dir === way) events.push({ type: 'zoom', factor: bounded(d / ref) });
        way ||= dir; ref = d;
      }
      return { events, owns: ['left', 'right'] };
    },
  };
}
