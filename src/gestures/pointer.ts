import type { GestureEvent, Recognizer, Side } from './types';

const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Pointing = index out, middle, ring and pinky curled. The thumb is ignored: real hands point with it out or in.
export function pointerRecognizer(): Recognizer {
  const active = new Set<Side>();
  return {
    update(frame) {
      const events: GestureEvent[] = [], owns: Side[] = [], now = new Set<Side>();
      for (const h of frame.hands) {
        const f = h.fingers;
        if (f.index !== 'extended' || f.middle !== 'curled' || f.ring !== 'curled' || f.pinky !== 'curled') continue;
        now.add(h.side);
        owns.push(h.side);
        events.push({ type: 'pointer', hand: h.side, x: clamp(h.landmarks[8].x), y: clamp(h.landmarks[8].y) });
      }
      for (const side of active) if (!now.has(side)) events.push({ type: 'pointer-lost', hand: side });
      active.clear();
      now.forEach((s) => active.add(s));
      return { events, owns };
    },
  };
}
