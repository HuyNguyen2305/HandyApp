import type { HandState } from '../hands/types';
import { BLOOM_TOUCH, LET_GO_S, PINCH_OFF, PINCH_ON, POSE_CHANGE_S, STILL_BAND, ZOOM_DEADBAND, ZOOM_FOLLOW, ZOOM_GAIN, ZOOM_HOLD_S, ZOOM_MAX_STEP, ZOOM_START_S, ZOOM_STEP } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const bounded = (factor: number) => Math.min(ZOOM_MAX_STEP, Math.max(1 / ZOOM_MAX_STEP, factor));

// Thumb and index close with the middle tip as close (it opens with the index): the zoom's closed end, not a pinch. Shared with the pinch recognizer.
export const threeTips = (h: HandState) => { const lm = h.landmarks; return h.pinch < PINCH_ON && dist(lm[4], lm[12]) < dist(lm[4], lm[8]) + BLOOM_TOUCH * h.size; };

// Three fingers (the user, 2026-12-10): thumb, index and middle opening zoom in, closing zoom out, like two fingers on a phone. Ring and
// pinky curled; the middle takes part, so pointing (middle curled) never zooms, however the thumb moves. The distance from the thumb tip
// to the point between the index and middle tips sets the zoom, in palm lengths (wrist to middle knuckle), which, unlike the palm width,
// does not shrink when the hand turns sideways. Equal finger travel is an equal zoom ratio, so starting from touching tips does not jump.
// The zoom follows in small steps both ways, but only while the distance keeps really moving (ZOOM_STEP within ZOOM_HOLD_S): wobble does
// not zoom. It starts only after the distance has moved one way for ZOOM_START_S, so a hand changing shape is not a zoom. Thumb and index
// touching without the middle is a pinch: the hand is the drag's until the tips part past PINCH_OFF (the drag's own limits), and the
// fingers opening after it are letting go, not a zoom, until they pause.
const zoomShape = (f: Record<string, string>) => f.ring === 'curled' && f.pinky === 'curled' && !(f.index === 'extended' && f.middle === 'curled');
export function spreadRecognizer(): Recognizer {
  const slots: Partial<Record<Side, { ref: number; anchor: number; moved: number; last: number; dir: number; way: number; dirSince: number; letGo: boolean }>> = {};
  const down: Partial<Record<Side, boolean>> = {}, released: Partial<Record<Side, number>> = {}; // pinched, and when it last let go
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        if (h && h.pinch < PINCH_ON && !threeTips(h)) down[side] = true;
        else if (h && down[side] && h.pinch >= PINCH_OFF) { down[side] = false; released[side] = t; }
        if (!h || !zoomShape(h.fingers) || down[side]) { delete slots[side]; continue; }
        const lm = h.landmarks, tips = { x: (lm[8].x + lm[12].x) / 2, y: (lm[8].y + lm[12].y) / 2 };
        const gap = dist(lm[4], tips) / Math.max(dist(lm[0], lm[9]), 1e-3);
        const s = slots[side] ??= { ref: gap, anchor: gap, moved: -Infinity, last: gap, dir: 0, way: 0, dirSince: t, letGo: t - (released[side] ?? -Infinity) < LET_GO_S };
        const dir = Math.abs(gap - s.last) < STILL_BAND ? 0 : Math.sign(gap - s.last); // 0: still
        if (dir !== s.dir) { s.dir = dir; s.dirSince = t; }
        // Turning back: a new zoom counts from the turning point, so wobble after a zoom does not keep it going.
        if (dir !== 0 && dir === -s.way) s.anchor = s.last;
        if (dir !== 0) s.way = dir;
        s.last = gap;
        if (s.letGo) { // just after a pinch: follow the opening fingers silently until they pause
          s.ref = s.anchor = gap;
          if (dir === 0 && t - s.dirSince >= ZOOM_START_S) s.letGo = false;
          continue;
        }
        // Index and middle both curled: a fist, or the fingers just bunched. Only the thumb moves (a thumbs up, a hand opening), so follow
        // silently; a real opening straightens the fingers and zooms from there.
        if (h.fingers.index === 'curled' && h.fingers.middle === 'curled') { s.ref = s.anchor = gap; continue; }
        const zooming = t - s.moved <= ZOOM_HOLD_S, steady = s.dir !== 0 && t - s.dirSince >= ZOOM_START_S;
        if (Math.abs(gap - s.anchor) > ZOOM_STEP && (zooming || steady)) { s.anchor = gap; s.moved = t; }
        if (t - s.moved > ZOOM_HOLD_S) continue;
        owns.push(side);
        if (Math.abs(gap - s.ref) > ZOOM_FOLLOW) {
          const factor = bounded(Math.exp(ZOOM_GAIN * (gap - s.ref)));
          events.push({ type: 'zoom', factor });
          s.ref += Math.log(factor) / ZOOM_GAIN; // what the bound held back comes next frame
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
