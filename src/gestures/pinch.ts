import type { HandState } from '../hands/types';
import { DOUBLE_PINCH_RADIUS, DOUBLE_PINCH_S, DRAG_START, HOLD_OPTIONS_S, LOSS_GRACE_S, PINCH_OFF, PINCH_ON } from './thresholds';
import type { GestureEvent, Recognizer, Side } from './types';

type Pt = { x: number; y: number };
type Slot = {
  mode: 'idle' | 'down' | 'wait'; // wait = released, may still become a double pinch
  startT: number; releasedAt: number; lostAt: number | null;
  start: Pt; at: Pt;
  dragging: boolean;
  fired: boolean; // options or open already happened for this press: nothing else may follow from it
};
const fresh = (): Slot => ({ mode: 'idle', startT: 0, releasedAt: 0, lostAt: null, start: { x: 0, y: 0 }, at: { x: 0, y: 0 }, dragging: false, fired: false });
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mid = (h: HandState): Pt => ({ x: clamp((h.landmarks[4].x + h.landmarks[8].x) / 2), y: clamp((h.landmarks[4].y + h.landmarks[8].y) / 2) });
// A fist also brings the thumb tip close to the index tip; a real pinch keeps the thumb or the index out.
const pinchShape = (h: HandState) => h.fingers.thumb === 'extended' || h.fingers.index === 'extended';

export function pinchRecognizer(): Recognizer {
  const slots: Record<Side, Slot> = { left: fresh(), right: fresh() };
  function step(side: Side, h: HandState | undefined, t: number, ev: GestureEvent[]): boolean {
    const s = slots[side], pos = h ? mid(h) : s.at;
    const lose = () => { slots[side] = fresh(); ev.push({ type: 'pointer-lost', hand: side }); return false; };
    if (s.mode === 'down') {
      if (!h) {
        s.lostAt ??= t;
        if (t - s.lostAt <= LOSS_GRACE_S) return true;
        if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'end', dx: s.at.x - s.start.x, dy: s.at.y - s.start.y });
        return lose();
      }
      s.lostAt = null;
      if (h.pinch >= PINCH_OFF) {
        if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'end', dx: pos.x - s.start.x, dy: pos.y - s.start.y });
        if (s.dragging || s.fired) return lose();
        s.mode = 'wait'; s.releasedAt = t;
        ev.push({ type: 'pointer', hand: side, x: s.start.x, y: s.start.y });
        return true;
      }
      s.at = pos;
      ev.push({ type: 'pointer', hand: side, x: pos.x, y: pos.y });
      if (!s.dragging && !s.fired && Math.hypot(pos.x - s.start.x, pos.y - s.start.y) >= DRAG_START) {
        s.dragging = true;
        ev.push({ type: 'drag', hand: side, phase: 'start', dx: 0, dy: 0 });
      }
      if (s.dragging) ev.push({ type: 'drag', hand: side, phase: 'move', dx: pos.x - s.start.x, dy: pos.y - s.start.y });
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
        Object.assign(s, { mode: 'down', startT: t, start: pos, at: pos, dragging: false, fired: near, lostAt: null });
        return true;
      }
      ev.push({ type: 'pointer', hand: side, x: s.start.x, y: s.start.y });
      return true;
    }
    if (h && pinchShape(h) && h.pinch < PINCH_ON) {
      Object.assign(s, { mode: 'down', startT: t, start: pos, at: pos, dragging: false, fired: false, lostAt: null });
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
