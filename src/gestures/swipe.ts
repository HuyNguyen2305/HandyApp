import { LOSS_GRACE_S, SETTLE_S, SWIPE_COOLDOWN_S, SWIPE_DISTANCE, SWIPE_SPEED } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Dir = 'left' | 'right' | 'up' | 'down';
type Slot = { since: number; lastSeen: number; travel: { x: number; y: number }; armed: boolean; last: { dir: Dir; until: number } | null };
const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' } as const;

// Reads only: it never owns a hand, since nothing below it cares about an open palm.
export function swipeRecognizer(): Recognizer {
  const slots: Partial<Record<Side, Slot>> = {};
  return {
    update(frame) {
      const events: GestureEvent[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        let s = slots[side];
        if (!h) { if (s && t - s.lastSeen > LOSS_GRACE_S) delete slots[side]; continue; }
        const dt = s ? t - s.lastSeen : 0;
        s ??= slots[side] = { since: t, lastSeen: t, travel: { x: 0, y: 0 }, armed: true, last: null };
        s.lastSeen = t;
        const f = h.fingers, open = f.index === 'extended' && f.middle === 'extended' && f.ring === 'extended' && f.pinky === 'extended';
        const { x: vx, y: vy } = h.velocity;
        if (!open || Math.hypot(vx, vy) < SWIPE_SPEED) { s.travel = { x: 0, y: 0 }; s.armed = true; continue; }
        if (!s.armed || t - s.since < SETTLE_S) continue;
        s.travel.x += vx * dt; s.travel.y += vy * dt;
        if (Math.hypot(s.travel.x, s.travel.y) < SWIPE_DISTANCE) continue;
        const horizontal = Math.abs(s.travel.x) >= Math.abs(s.travel.y);
        const dir: Dir = horizontal ? (s.travel.x > 0 ? 'right' : 'left') : s.travel.y > 0 ? 'down' : 'up';
        s.travel = { x: 0, y: 0 }; s.armed = false; // one swipe per stroke
        if (s.last && s.last.dir === opposite[dir] && t < s.last.until) continue; // the hand coming back after a swipe
        events.push({ type: 'swipe', hand: side, dir });
        s.last = { dir, until: t + SWIPE_COOLDOWN_S };
      }
      return { events, owns: [] };
    },
  };
}
