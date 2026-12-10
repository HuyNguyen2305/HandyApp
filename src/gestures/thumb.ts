import type { HandState } from '../hands/types';
import { LOSS_GRACE_S, THUMB_MOVE, THUMB_SWIPE, THUMB_SWIPE_S, THUMB_TAP_S, THUMB_UP, VOLUME_STEP, VOLUME_STEP_S } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Dir = 'up' | 'down';
type Slot = { dir: Dir; since: number; lastSeen: number; start: { x: number; y: number }; maxMoved: number; fired: boolean; held: boolean; nextVolume: number };

function pose(h: HandState): Dir | null {
  const f = h.fingers;
  if (f.thumb !== 'extended' || f.index !== 'curled' || f.middle !== 'curled' || f.ring !== 'curled' || f.pinky !== 'curled') return null;
  const lift = (h.landmarks[2].y - h.landmarks[4].y) / h.size; // image y grows downwards: positive = tip above its knuckle
  return lift > THUMB_UP ? 'up' : lift < -THUMB_UP ? 'down' : null;
}

// Thumb up: a tap confirms, a hold raises the volume, a swipe to the right toggles the file bar. Thumb down held lowers the volume.
export function thumbRecognizer(): Recognizer {
  const slots: Partial<Record<Side, Slot>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      const end = (side: Side, s: Slot) => {
        if (s.dir === 'up' && !s.fired && !s.held && s.maxMoved <= THUMB_MOVE && s.lastSeen - s.since < THUMB_TAP_S) events.push({ type: 'confirm', hand: side });
        delete slots[side];
      };
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side), p = h && pose(h), s = slots[side];
        if (!h || !p) {
          if (s && !(h === undefined && t - s.lastSeen <= LOSS_GRACE_S)) end(side, s); // a lost frame or two keeps the hold
          continue;
        }
        if (s && s.dir !== p) end(side, s);
        const at = h.landmarks[0], cur = slots[side] ??= { dir: p, since: t, lastSeen: t, start: { x: at.x, y: at.y }, maxMoved: 0, fired: false, held: false, nextVolume: 0 };
        cur.lastSeen = t;
        owns.push(side);
        cur.maxMoved = Math.max(cur.maxMoved, Math.hypot(at.x - cur.start.x, at.y - cur.start.y));
        if (cur.dir === 'up' && !cur.fired && !cur.held && at.x - cur.start.x >= THUMB_SWIPE && t - cur.since <= THUMB_SWIPE_S) { cur.fired = true; events.push({ type: 'sidebar' }); }
        if (!cur.fired && t - cur.since >= THUMB_TAP_S) cur.held = true;
        if (cur.held && t >= cur.nextVolume) { events.push({ type: 'volume', delta: cur.dir === 'up' ? VOLUME_STEP : -VOLUME_STEP }); cur.nextVolume = t + VOLUME_STEP_S; }
      }
      return { events, owns };
    },
  };
}
