import type { HandState } from '../hands/types';
import { BLOOM_TOUCH, DRAG_START, LOSS_GRACE_S, PINCH_OFF, PINCH_ON } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
// The middle tip goes with the index tip: about as near the thumb tip (it opens with the index), not curled away as in a two-finger pinch.
const middleWith = (h: HandState) => dist(h.landmarks[4], h.landmarks[12]) < dist(h.landmarks[4], h.landmarks[8]) + BLOOM_TOUCH * h.size;
// Index and middle tips out past their knuckles, where they meet the thumb; a fist folds them into the palm instead.
const tipsOut = (lm: HandState['landmarks']) => dist(lm[8], lm[0]) > dist(lm[5], lm[0]) && dist(lm[12], lm[0]) > dist(lm[9], lm[0]);
// Thumb, index and middle tips together: the closed end of the three-finger zoom in.
export const threeTips = (h: HandState) => h.pinch < PINCH_ON && middleWith(h);
export const gripShape = (h: HandState) => middleWith(h) && tipsOut(h.landmarks);
// The three-finger grip (the user, 2026-12-10): three tips together, out past the knuckles. Moved, it drags.
export const grip = (h: HandState) => h.pinch < PINCH_ON && gripShape(h);

// A grip moved: a drag (scrub a video, turn book pages). A grip that does not move does nothing here; opened, it is a zoom in.
// A two-finger pinch is not a drag: thumb and index closing zoom out (the user, 2026-12-10).
type Slot = {
  down: boolean; startT: number; lostAt: number | null; offSince: number | null; // offSince: when the hand stopped looking like a grip
  at: Pt; // between the thumb and index tips: where the hand points
  wrist0: Pt; wrist: Pt; // the wrist: what a drag measures, because fingers closing into a grip move the tips but not the wrist
  dragging: boolean;
};
const origin = { x: 0, y: 0 };
const fresh = (): Slot => ({ down: false, startT: 0, lostAt: null, offSince: null, at: origin, wrist0: origin, wrist: origin, dragging: false });
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mid = (h: HandState): Pt => ({ x: clamp((h.landmarks[4].x + h.landmarks[8].x) / 2), y: clamp((h.landmarks[4].y + h.landmarks[8].y) / 2) });
const wristOf = (h: HandState): Pt => ({ x: h.landmarks[0].x, y: h.landmarks[0].y });

export function gripRecognizer(): Recognizer {
  const slots: Record<Side, Slot> = { left: fresh(), right: fresh() };
  function step(side: Side, h: HandState | undefined, t: number, ev: GestureEvent[]): boolean {
    const s = slots[side], pos = h ? mid(h) : s.at, wrist = h ? wristOf(h) : s.wrist;
    const lose = () => { slots[side] = fresh(); ev.push({ type: 'pointer-lost', hand: side }); return false; };
    const end = () => { if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'end', dx: wrist.x - s.wrist0.x, dy: wrist.y - s.wrist0.y }); return lose(); };
    if (!s.down) {
      if (!h || !grip(h)) return false;
      Object.assign(s, { down: true, startT: t, at: pos, wrist0: wrist, wrist, dragging: false, lostAt: null, offSince: null });
      ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
      return true;
    }
    if (!h) {
      s.lostAt ??= t;
      return t - s.lostAt <= LOSS_GRACE_S || end();
    }
    s.lostAt = null;
    // A hand closing into a fist passes through a grip for a frame or two: once it reads as a fist, let it go at once so the fist
    // gestures get it. A grip held longer is real, and its fingers can read as a fist for a few frames: hold on through that.
    if (!gripShape(h)) {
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
