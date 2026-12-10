import type { FingerName, Hand, HandFrame, HandState, Landmark } from './types';

const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);

// Landmark indexes: wrist 0; per finger MCP, PIP, DIP, TIP.
const FINGERS: [Exclude<FingerName, 'thumb'>, number, number][] = [['index', 6, 8], ['middle', 10, 12], ['ring', 14, 16], ['pinky', 18, 20]];

type FingerState = 'extended' | 'curled';
type Memory = { wrist: Landmark; time: number; fingers: Record<FingerName, FingerState>; pending: Record<FingerName, number> };

// shortcut: thresholds are plain geometry, not tuned on many hands; retune on recorded data.
function rawFingers(lm: Landmark[]): Record<FingerName, FingerState> {
  const f = { thumb: dist(lm[4], lm[17]) > dist(lm[3], lm[17]) ? 'extended' : 'curled' } as Record<FingerName, FingerState>;
  for (const [name, pip, tip] of FINGERS) f[name] = dist(lm[tip], lm[0]) > dist(lm[pip], lm[0]) ? 'extended' : 'curled';
  return f;
}

export function createDescriber() {
  let memory: Partial<Record<'left' | 'right', Memory>> = {};
  return {
    describe(hands: Hand[], time: number): HandFrame {
      const next: typeof memory = {};
      const states: HandState[] = hands.map((h) => {
        const lm = h.landmarks, seen = memory[h.side], now = rawFingers(lm);
        const fingers = { ...(seen?.fingers ?? now) }, pending = { ...(seen?.pending ?? { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 }) };
        for (const name of Object.keys(now) as FingerName[]) { // a state changes only after two frames in a row disagree with it
          if (now[name] === fingers[name]) pending[name] = 0;
          else if (++pending[name] >= 2) { fingers[name] = now[name]; pending[name] = 0; }
        }
        const dt = seen ? (time - seen.time) / 1000 : 0;
        const velocity = seen && dt > 0 ? { x: (lm[0].x - seen.wrist.x) / dt, y: (lm[0].y - seen.wrist.y) / dt } : { x: 0, y: 0 };
        next[h.side] = { wrist: lm[0], time, fingers, pending };
        return { ...h, fingers, velocity, pinch: Math.min(1, dist(lm[4], lm[8]) / (1.5 * h.size)) };
      });
      memory = next; // a hand that was absent starts fresh
      const [a, b] = states;
      return { time, hands: states, twoHandDistance: states.length === 2 ? dist(a.landmarks[0], b.landmarks[0]) : null };
    },
  };
}
