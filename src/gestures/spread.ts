import { grip } from './grip';
import { CURL_SHARE, DRAG_START, LET_GO_S, PINCH_OFF, POSE_CHANGE_S, STILL_BAND, ZOOM_DEADBAND, ZOOM_FOLLOW, ZOOM_GAIN, ZOOM_HOLD_S, ZOOM_MAX_STEP, ZOOM_START_S, ZOOM_STEP } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const bounded = (factor: number) => Math.min(ZOOM_MAX_STEP, Math.max(1 / ZOOM_MAX_STEP, factor));
type Fingers = Record<string, string>;

// One hand, two shapes, one way each (the user, 2026-12-10): three fingers (thumb, index, middle; ring and pinky curled) opening zoom
// in, measured from the thumb tip to the point between the index and middle tips; thumb and index (pointing: middle, ring and pinky
// curled) closing zoom out, measured between their tips. The other way is the hand relaxing: it moves the start of the next stroke,
// quietly. Distances are in palm lengths (wrist to middle knuckle), which, unlike the palm width, do not shrink when the hand turns.
// Equal finger travel is an equal zoom ratio, so starting from touching tips does not jump. The zoom follows in small steps while the
// distance keeps really moving (ZOOM_STEP within ZOOM_HOLD_S), so wobble does not zoom, and starts only after it has moved one way for
// ZOOM_START_S, so a hand changing shape is not a zoom. A three-finger grip that moved is a drag: the fingers opening after it are
// letting go, not a zoom, until they pause.
type Kind = 'in' | 'out';
const kindOf = (f: Fingers): Kind | null => {
  if (f.ring !== 'curled' || f.pinky !== 'curled') return null;
  return f.index === 'extended' && f.middle === 'curled' ? 'out' : 'in';
};
export function spreadRecognizer(): Recognizer {
  const slots: Partial<Record<Side, { kind: Kind; ref: number; anchor: number; moved: number; last: number; dir: number; way: number; dirSince: number; letGo: boolean; far: number; reach: number }>> = {};
  // A grip, from where its wrist was when it closed until thumb and index part past PINCH_OFF (the drag's own limits); dragged: it
  // moved DRAG_START (the drag's own rule), and when it lets go, the time.
  const held: Partial<Record<Side, Pt>> = {}, dragged: Partial<Record<Side, boolean>> = {}, released: Partial<Record<Side, number>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side), wrist = h?.landmarks[0];
        if (h && grip(h)) held[side] ??= { x: wrist!.x, y: wrist!.y };
        else if (!h || h.pinch >= PINCH_OFF) delete held[side];
        if (held[side] && dist(wrist!, held[side]!) >= DRAG_START) dragged[side] = true;
        if (!held[side] && dragged[side]) { dragged[side] = false; released[side] = t; }
        const kind = h ? kindOf(h.fingers) : null;
        if (!h || !kind || held[side] && dragged[side] || slots[side]?.kind !== kind) delete slots[side];
        if (!h || !kind || held[side] && dragged[side]) continue;
        const lm = h.landmarks, way = kind === 'in' ? 1 : -1; // the way that zooms
        const to = kind === 'in' ? { x: (lm[8].x + lm[12].x) / 2, y: (lm[8].y + lm[12].y) / 2 } : lm[8];
        const palm = Math.max(dist(lm[0], lm[9]), 1e-3), gap = dist(lm[4], to) / palm, reach = dist(lm[8], lm[0]) / palm;
        const s = slots[side] ??= { kind, ref: gap, anchor: gap, moved: -Infinity, last: gap, dir: 0, way: 0, dirSince: t, letGo: t - (released[side] ?? -Infinity) < LET_GO_S, far: gap, reach };
        s.far = Math.max(s.far, gap); s.reach = Math.max(s.reach, reach);
        const dir = Math.abs(gap - s.last) < STILL_BAND ? 0 : Math.sign(gap - s.last); // 0: still
        if (dir !== s.dir) { s.dir = dir; s.dirSince = t; }
        // Turning back: a new zoom counts from the turning point, so wobble after a zoom does not keep it going.
        if (dir !== 0 && dir === -s.way) s.anchor = s.last;
        if (dir !== 0) s.way = dir;
        s.last = gap;
        if (s.letGo) { // just after a grip drag: follow the opening fingers silently until they pause
          s.ref = s.anchor = gap;
          if (dir === 0 && t - s.dirSince >= ZOOM_START_S) s.letGo = false;
          continue;
        }
        // Index and middle both curled: a fist, or the fingers just bunched. Only the thumb moves (a thumbs up, a hand opening), so follow
        // silently; a real opening straightens the fingers and zooms from there.
        if (kind === 'in' && h.fingers.index === 'curled' && h.fingers.middle === 'curled') { s.ref = s.anchor = gap; continue; }
        // Thumb and index closing with the index tip pulling in toward the wrist: the hand curling up into a fist or a thumbs up. A zoom out
        // is the thumb closing in on the index, which may bend a little.
        if (kind === 'out' && s.reach - reach > CURL_SHARE * (s.far - gap)) { s.ref = s.anchor = gap; continue; }
        if ((gap - s.ref) * way < 0) s.ref = gap; // the other way: the hand relaxing; the next stroke zooms from here
        const zooming = t - s.moved <= ZOOM_HOLD_S, steady = s.dir === way && t - s.dirSince >= ZOOM_START_S;
        if ((gap - s.anchor) * way > ZOOM_STEP && (zooming || steady)) { s.anchor = gap; s.moved = t; }
        if (t - s.moved > ZOOM_HOLD_S) continue;
        owns.push(side);
        if ((gap - s.ref) * way > ZOOM_FOLLOW) {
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
