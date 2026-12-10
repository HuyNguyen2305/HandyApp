import type { HandState } from '../hands/types';
import { DOUBLE_PINCH_RADIUS, DOUBLE_PINCH_S, DRAG_START, HOLD_OPTIONS_S, LOSS_GRACE_S, PINCH_OFF, PINCH_ON } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
type Slot = {
  mode: 'idle' | 'down' | 'wait'; // wait = released, may still become a double pinch
  startT: number; releasedAt: number; lostAt: number | null;
  start: Pt; at: Pt; // the pinch point (between thumb and index tips): where the hand points
  wrist0: Pt; wrist: Pt; // the wrist: what a drag measures, because fingers closing into a pinch move the pinch point but not the wrist
  dragging: boolean;
  fired: boolean; // options or open already happened for this press: nothing else may follow from it
};
const origin = { x: 0, y: 0 };
const fresh = (): Slot => ({ mode: 'idle', startT: 0, releasedAt: 0, lostAt: null, start: origin, at: origin, wrist0: origin, wrist: origin, dragging: false, fired: false });
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mid = (h: HandState): Pt => ({ x: clamp((h.landmarks[4].x + h.landmarks[8].x) / 2), y: clamp((h.landmarks[4].y + h.landmarks[8].y) / 2) });
const wristOf = (h: HandState): Pt => ({ x: h.landmarks[0].x, y: h.landmarks[0].y });
// A fist also brings the thumb tip close to the index tip; a real pinch keeps the thumb or the index out.
const pinchShape = (h: HandState) => h.fingers.thumb === 'extended' || h.fingers.index === 'extended';

export function pinchRecognizer(): Recognizer {
  const slots: Record<Side, Slot> = { left: fresh(), right: fresh() };
  function step(side: Side, h: HandState | undefined, t: number, ev: GestureEvent[]): boolean {
    const s = slots[side], pos = h ? mid(h) : s.at, wrist = h ? wristOf(h) : s.wrist;
    const lose = () => { slots[side] = fresh(); ev.push({ type: 'pointer-lost', hand: side }); return false; };
    const dragEnd = () => { if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'end', dx: wrist.x - s.wrist0.x, dy: wrist.y - s.wrist0.y }); };
    const press = (fired: boolean) => Object.assign(s, { mode: 'down', startT: t, start: pos, at: pos, wrist0: wrist, wrist, dragging: false, fired, lostAt: null });
    if (s.mode === 'down') {
      if (!h) {
        s.lostAt ??= t;
        if (t - s.lostAt <= LOSS_GRACE_S) return true;
        dragEnd();
        return lose();
      }
      s.lostAt = null;
      // The fingers read as open for a frame or two while a hand closes, so a closing fist can look like a pinch at first.
      // Once it reads as a fist, let it go (no click) so the fist gestures get it.
      if (!pinchShape(h)) { dragEnd(); return lose(); }
      if (h.pinch >= PINCH_OFF) {
        dragEnd();
        if (s.dragging || s.fired) return lose();
        s.mode = 'wait'; s.releasedAt = t;
        ev.push({ type: 'pointer', hand: side, x: s.start.x, y: s.start.y });
        return true;
      }
      s.at = pos; s.wrist = wrist;
      ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
      const dx = wrist.x - s.wrist0.x, dy = wrist.y - s.wrist0.y;
      if (!s.dragging && !s.fired && Math.hypot(dx, dy) >= DRAG_START) {
        s.dragging = true;
        ev.push({ type: 'drag', hand: side, phase: 'start', dx: 0, dy: 0 });
      }
      if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'move', dx, dy });
      else if (!s.fired && t - s.startT >= HOLD_OPTIONS_S) { s.fired = true; ev.push({ type: 'options', hand: side, x: pos.x, y: pos.y }); }
      return true;
    }
    if (s.mode === 'wait') {
      if (t - s.releasedAt > DOUBLE_PINCH_S) {
        ev.push({ type: 'choose', hand: side, x: s.start.x, y: s.start.y });
        return lose();
      }
      if (h && pinchShape(h) && h.pinch < PINCH_ON) {
        const near = Math.hypot(pos.x - s.start.x, pos.y - s.start.y) <= DOUBLE_PINCH_RADIUS;
        if (!near) ev.push({ type: 'choose', hand: side, x: s.start.x, y: s.start.y }); // too far to be a double: the first press is a choose, this one starts fresh
        else ev.push({ type: 'open', hand: side, x: pos.x, y: pos.y });
        ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
        press(near);
        return true;
      }
      ev.push({ type: 'pointer', hand: side, x: s.start.x, y: s.start.y });
      return true;
    }
    if (h && pinchShape(h) && h.pinch < PINCH_ON) {
      press(false);
      ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
      return true;
    }
    return false;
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
