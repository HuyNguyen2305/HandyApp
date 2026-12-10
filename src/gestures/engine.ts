import type { Shape } from '../hands/shape';
import type { HandFrame } from '../hands/types';
import { AXIS_RATIO, DRAG_START, LOCK_S, LOSS_GRACE_S, MOVE_DIST, PAIR_DEADBAND, VOLUME_EVERY_S, VOLUME_STEP, ZOOM_RATE } from './thresholds';
import type { GestureEvent, HandStatus, Side } from './types';

type Pt = { x: number; y: number };
type Dir = 'left' | 'right' | 'up' | 'down';
type Slot = {
  seen: Shape; since: number; lastSeen: number; // the shape the hand holds ('none' after LOSS_GRACE_S without one), since when, last in the frame
  locked: Shape | null; from: Pt; last: Pt; // the locked shape, the wrist where it locked, the wrist one frame ago
  armed: boolean; // false once a gesture fired: nothing more until the hand rests (an open palm locks, or it leaves the view)
  running: boolean; // this lock fired: a move or the L is done; a hold or a drag keeps going
  next: number; // a held volume's next step
  present: number; prevT: number; // when the hand was last in view; the previous frame's time
};

const sideways = (d: Dir) => d === 'left' || d === 'right';
const MOVES: Partial<Record<Shape, (d: Dir) => GestureEvent | null>> = { // null: that way does nothing
  point: (d) => (sideways(d) ? { type: 'page', dir: d === 'right' ? 1 : -1 } : { type: 'fullscreen', on: d === 'up' }),
  twoPoint: (d) => (sideways(d) ? { type: 'file', dir: d === 'right' ? 1 : -1 } : null),
  v: (d) => (sideways(d) ? null : { type: 'sidebar', open: d === 'up' }),
};
const CONTINUOUS = new Set<Shape>(['pinch', 'three', 'thumbUp', 'thumbDown', 'fist']);

// One state machine for the whole set (vault/gestures.md, "New set"). Per hand: a shape held LOCK_S locks; a moving shape (point, two-finger point, V)
// then fires once when the wrist has moved MOVE_DIST along one axis; a held shape (pinch, three fingers, thumbs) runs while held; the L
// fires once; a fist drags. After any of these the hand is spent until it rests: that rest is the wait between gestures. Two locked
// open palms zoom with their distance.
export function createGestureEngine() {
  const slots: Partial<Record<Side, Slot>> = {};
  let pairRef: number | null = null, inView: Side[] = [];

  return {
    update(frame: HandFrame): GestureEvent[] {
      const events: GestureEvent[] = [], t = frame.time / 1000;
      inView = frame.hands.map((h) => h.side);
      for (const side of ['left', 'right'] as const) {
        const h = frame.hands.find((x) => x.side === side);
        let s = slots[side];
        if (!h) { if (s && t - s.present >= LOSS_GRACE_S) delete slots[side]; continue; } // out of view long enough: rested
        const wrist = { x: h.landmarks[0].x, y: h.landmarks[0].y };
        s ??= slots[side] = { seen: 'none', since: t, lastSeen: t, locked: null, from: wrist, last: wrist, armed: true, running: false, next: 0, present: t, prevT: t };
        const dt = Math.min(0.1, t - s.prevT); // a long gap (a hidden tab) must not jump the zoom
        s.present = s.prevT = t;
        // A new shape starts its own count; a short stretch with no shape (blur while moving) keeps the one held.
        if (h.shape !== 'none') { if (h.shape !== s.seen) { s.seen = h.shape; s.since = t; } s.lastSeen = t; }
        else if (t - s.lastSeen > LOSS_GRACE_S) { s.seen = 'none'; s.locked = null; } // lost too long: the lock ends (but that is not rest)
        if (s.seen !== 'none' && s.seen !== s.locked && t - s.since >= LOCK_S) {
          s.locked = s.seen; s.from = wrist; s.running = false;
          if (s.locked === 'palm') s.armed = true; // rest
        }
        const shape = s.locked;
        if (shape && s.seen === shape && (s.armed || s.running)) {
          const fire = (e: GestureEvent) => { events.push(e); s!.armed = false; s!.running = true; };
          const dx = wrist.x - s.from.x, dy = wrist.y - s.from.y, ax = Math.abs(dx), ay = Math.abs(dy);
          const move = MOVES[shape];
          if (move) {
            const e = !s.running && Math.max(ax, ay) >= MOVE_DIST && Math.max(ax, ay) >= AXIS_RATIO * Math.min(ax, ay)
              ? move(ax >= ay ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down') : null;
            if (e) fire(e);
          } else if (shape === 'fist') {
            if (s.running) { if (wrist.x !== s.last.x || wrist.y !== s.last.y) events.push({ type: 'drag', dx: wrist.x - s.last.x, dy: wrist.y - s.last.y }); }
            else if (Math.hypot(dx, dy) >= DRAG_START) fire({ type: 'drag', dx, dy }); // the whole way from the lock, so nothing is lost
          } else if (h.shape !== shape) {
            // No label this frame: a moving hand (point, V, fist) keeps going through blur, but a held shape is not moving, so a
            // missing label is more likely the hand letting go: a held zoom or volume waits for its shape.
          } else if (shape === 'pinch' || shape === 'three') {
            fire({ type: 'zoom', factor: Math.exp((shape === 'three' ? 1 : -1) * Math.log(ZOOM_RATE) * dt) });
          } else if (shape === 'thumbUp' || shape === 'thumbDown') {
            if (!s.running || t >= s.next - 1e-9) { s.next = (s.running ? s.next : t) + VOLUME_EVERY_S; fire({ type: 'volume', delta: shape === 'thumbUp' ? VOLUME_STEP : -VOLUME_STEP }); }
          } else if (shape === 'l') {
            if (!s.running) fire({ type: 'playpause' });
          }
        }
        s.last = wrist;
      }
      // Two open palms, both locked: the zoom follows the distance between them.
      const palms = frame.twoHandDistance !== null && (['left', 'right'] as const).every((side) => slots[side]?.locked === 'palm' && slots[side]?.seen === 'palm');
      if (!palms) pairRef = null;
      else if (pairRef === null) pairRef = frame.twoHandDistance;
      else if (Math.abs(Math.log(frame.twoHandDistance! / pairRef)) > Math.log(1 + PAIR_DEADBAND)) {
        events.push({ type: 'zoom', factor: frame.twoHandDistance! / pairRef });
        pairRef = frame.twoHandDistance;
      }
      return events;
    },
    status(): HandStatus[] {
      return inView.flatMap((hand) => {
        const s = slots[hand];
        if (!s) return [];
        const phase = s.seen === 'none' || s.locked !== s.seen ? 'seen' : s.seen === 'palm' || s.armed || (s.running && CONTINUOUS.has(s.seen)) ? 'locked' : 'spent';
        return [{ hand, shape: s.seen, phase }];
      });
    },
  };
}
