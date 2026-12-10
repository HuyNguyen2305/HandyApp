import type { HandState } from '../hands/types';
import { threeTips } from './spread';
import { DRAG_START, LOSS_GRACE_S, PINCH_OFF, PINCH_ON } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

// Thumb and index tips together, then moved: a drag (scrub a video, turn book pages). A pinch that does not move does nothing:
// clicking is a thumbs up (the user, 2026-12-10), and open and "more options" are gone.
type Pt = { x: number; y: number };
type Slot = {
  down: boolean; startT: number; lostAt: number | null; offSince: number | null; // offSince: when the hand stopped looking like a pinch
  at: Pt; // the pinch point (between thumb and index tips): where the hand points
  wrist0: Pt; wrist: Pt; // the wrist: what a drag measures, because fingers closing into a pinch move the pinch point but not the wrist
  dragging: boolean;
};
const origin = { x: 0, y: 0 };
const fresh = (): Slot => ({ down: false, startT: 0, lostAt: null, offSince: null, at: origin, wrist0: origin, wrist: origin, dragging: false });
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mid = (h: HandState): Pt => ({ x: clamp((h.landmarks[4].x + h.landmarks[8].x) / 2), y: clamp((h.landmarks[4].y + h.landmarks[8].y) / 2) });
const wristOf = (h: HandState): Pt => ({ x: h.landmarks[0].x, y: h.landmarks[0].y });
// A fist also brings the thumb tip close to the index tip; a real pinch keeps the thumb or the index out. Three tips touching is the zoom.
const pinchShape = (h: HandState) => (h.fingers.thumb === 'extended' || h.fingers.index === 'extended') && !threeTips(h);

export function pinchRecognizer(): Recognizer {
  const slots: Record<Side, Slot> = { left: fresh(), right: fresh() };
  function step(side: Side, h: HandState | undefined, t: number, ev: GestureEvent[]): boolean {
    const s = slots[side], pos = h ? mid(h) : s.at, wrist = h ? wristOf(h) : s.wrist;
    const lose = () => { slots[side] = fresh(); ev.push({ type: 'pointer-lost', hand: side }); return false; };
    const end = () => { if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'end', dx: wrist.x - s.wrist0.x, dy: wrist.y - s.wrist0.y }); return lose(); };
    if (!s.down) {
      if (!h || !pinchShape(h) || h.pinch >= PINCH_ON) return false;
      Object.assign(s, { down: true, startT: t, at: pos, wrist0: wrist, wrist, dragging: false, lostAt: null, offSince: null });
      ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
      return true;
    }
    if (!h) {
      s.lostAt ??= t;
      return t - s.lostAt <= LOSS_GRACE_S || end();
    }
    s.lostAt = null;
    // A hand closing into a fist looks like a pinch for a frame or two: once it reads as a fist, let it go at once so the fist
    // gestures get it. A pinch held longer is real, and its bent finger can read as a fist for a few frames: hold on through that.
    if (!pinchShape(h)) {
      s.offSince ??= t;
      if (t - s.startT < LOSS_GRACE_S || t - s.offSince > LOSS_GRACE_S) return end();
      return true;
    }
    s.offSince = null;
    if (h.pinch >= PINCH_OFF) return end();
    s.at = pos; s.wrist = wrist;
    ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
    const dx = wrist.x - s.wrist0.x, dy = wrist.y - s.wrist0.y;
    if (!s.dragging && Math.hypot(dx, dy) >= DRAG_START) {
      s.dragging = true;
      ev.push({ type: 'drag', hand: side, phase: 'start', dx: 0, dy: 0 });
    }
    if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'move', dx, dy });
    return true;
  }
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], t = frame.time / 1000;
      for (const side of ['left', 'right'] as const) {
        if (step(side, frame.hands.find((h) => h.side === side), t, events)) owns.push(side);
      }
      return { events, owns };
    },
  };
}
